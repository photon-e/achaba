from django.contrib.auth import get_user_model
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.db.models import Avg
from django.db import transaction
from rest_framework import generics, permissions, serializers, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView
from django.http import HttpResponse

from apps.accounts.models import RiderProfile

from .firebase import publish_ride_update
from .models import Ride, RideMessage, RideShare
from .serializers import NearbyRiderSerializer, RideActionSerializer, RideMessageSerializer, RideRequestSerializer, RideSerializer
from .services import calculate_fare, find_nearest_riders, haversine_distance_km
from .notifications import send_user_push


User = get_user_model()


class IsCustomer(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == User.Role.CUSTOMER


class IsRider(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == User.Role.RIDER


class RideRequestView(generics.CreateAPIView):
    serializer_class = RideRequestSerializer
    permission_classes = [IsCustomer]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        ride = serializer.save()
        nearest_riders = find_nearest_riders(ride.pickup_lat, ride.pickup_lng, limit=1)
        assigned_rider = None
        if nearest_riders:
            _, profile = nearest_riders[0]
            assigned_rider = profile.user
            ride.rider = assigned_rider
            ride.save(update_fields=["rider", "updated_at"])
            publish_ride_update(
                f"rider-{assigned_rider.id}",
                {"event": "ride_requested", "ride_id": ride.id, "status": ride.status},
            )
            send_user_push(assigned_rider, "New Achaba ride request", "A customer nearby needs a ride.", {"ride_id": ride.id, "event": "ride_requested"})
        data = RideSerializer(ride).data
        return Response(
            {
                "ride": data,
                "auto_assigned_rider_id": assigned_rider.id if assigned_rider else None,
                "message": "Ride created successfully",
            },
            status=status.HTTP_201_CREATED,
        )


class RideEstimateView(APIView):
    permission_classes = [IsCustomer]

    def post(self, request):
        serializer = RideRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data
        distance = haversine_distance_km(values["pickup_lat"], values["pickup_lng"], values["destination_lat"], values["destination_lng"])
        # MVP road ETA uses a conservative urban average; map routing will replace this estimate later.
        eta_minutes = max(1, round(distance / 20 * 60))
        return Response({"distance_km": round(distance, 2), "fare": f"{calculate_fare(distance):.2f}", "eta_minutes": eta_minutes})


class NearbyRidersView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        lat = float(request.query_params.get("lat", 6.5244))
        lng = float(request.query_params.get("lng", 3.3792))
        nearby = find_nearest_riders(lat, lng, limit=5)
        serializer = NearbyRiderSerializer(
            [{"rider": item[1], "distance_km": round(item[0], 2)} for item in nearby],
            many=True,
        )
        return Response(serializer.data)


class RideActionBaseView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    allowed_from_statuses: tuple[str, ...] = ()
    target_status: str = ""
    timestamp_field: str = ""

    def post(self, request):
        serializer = RideActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        ride = get_object_or_404(Ride, id=serializer.validated_data["ride_id"])
        self.validate_actor(request.user, ride)
        if ride.status not in self.allowed_from_statuses:
            return Response(
                {"detail": f"Ride must be in {', '.join(self.allowed_from_statuses)} state"},
                status=status.HTTP_400_BAD_REQUEST,
            )
        ride.status = self.target_status
        if self.timestamp_field:
            setattr(ride, self.timestamp_field, timezone.now())
        if self.target_status == Ride.Status.ACCEPTED and not ride.rider:
            ride.rider = request.user
        ride.save()
        publish_ride_update(f"ride-{ride.id}", {"event": "ride_status_changed", "status": ride.status})
        recipient = ride.user if request.user == ride.rider else ride.rider
        send_user_push(recipient, "Ride update", f"Your ride is now {ride.status}.", {"ride_id": ride.id, "status": ride.status})
        return Response({"message": f"Ride {self.target_status}", "ride": RideSerializer(ride).data})

    def validate_actor(self, user, ride: Ride):
        raise NotImplementedError


class RideAcceptView(RideActionBaseView):
    permission_classes = [IsRider]
    allowed_from_statuses = (Ride.Status.REQUESTED,)
    target_status = Ride.Status.ACCEPTED
    timestamp_field = "accepted_at"

    def validate_actor(self, user, ride: Ride):
        if not RiderProfile.objects.filter(user=user, is_online=True).exists():
            raise PermissionDenied("Rider must be online to accept rides")
        if ride.rider and ride.rider != user:
            raise PermissionDenied("Ride assigned to another rider")


class RideStartView(RideActionBaseView):
    permission_classes = [IsRider]
    allowed_from_statuses = (Ride.Status.ACCEPTED,)
    target_status = Ride.Status.ONGOING
    timestamp_field = "started_at"

    def validate_actor(self, user, ride: Ride):
        if ride.rider != user:
            raise PermissionDenied("Only assigned rider can start")


class RideCompleteView(RideActionBaseView):
    permission_classes = [IsRider]
    allowed_from_statuses = (Ride.Status.ONGOING,)
    target_status = Ride.Status.COMPLETED
    timestamp_field = "completed_at"

    def validate_actor(self, user, ride: Ride):
        if ride.rider != user:
            raise PermissionDenied("Only assigned rider can complete")


class RideHistoryView(generics.ListAPIView):
    serializer_class = RideSerializer

    def get_queryset(self):
        user = self.request.user
        if user.role == User.Role.RIDER:
            return Ride.objects.filter(rider=user)
        return Ride.objects.filter(user=user)


class RideMessagesView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_ride(self, request, ride_id):
        ride = get_object_or_404(Ride, id=ride_id)
        if request.user != ride.user and request.user != ride.rider:
            raise PermissionDenied("Only ride participants can access messages")
        return ride

    def get(self, request, ride_id):
        ride = self.get_ride(request, ride_id)
        return Response(RideMessageSerializer(ride.messages.select_related("sender"), many=True).data)

    def post(self, request, ride_id):
        ride = self.get_ride(request, ride_id)
        serializer = RideMessageSerializer(data={**request.data, "ride": ride.id})
        serializer.is_valid(raise_exception=True)
        message = serializer.save(sender=request.user, ride=ride)
        return Response(RideMessageSerializer(message).data, status=status.HTTP_201_CREATED)


class RideShareView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, ride_id):
        ride = get_object_or_404(Ride, id=ride_id)
        if request.user != ride.user and request.user != ride.rider:
            raise PermissionDenied("Only ride participants can share this trip")
        share = ride.shares.filter(created_by=request.user, revoked_at__isnull=True).first()
        if share is None:
            share = RideShare.objects.create(ride=ride, created_by=request.user)
        return Response({"token": str(share.token)})

    def delete(self, request, ride_id):
        ride = get_object_or_404(Ride, id=ride_id)
        if request.user != ride.user and request.user != ride.rider:
            raise PermissionDenied("Only ride participants can revoke this trip share")
        ride.shares.filter(created_by=request.user, revoked_at__isnull=True).update(revoked_at=timezone.now())
        return Response(status=status.HTTP_204_NO_CONTENT)


class PublicRideShareView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, token):
        page = f'''<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Shared Achaba trip</title>
<style>*{{box-sizing:border-box}}body{{margin:0;background:#f3f6f3;color:#17231d;font:16px system-ui,-apple-system,sans-serif}}main{{max-width:680px;margin:32px auto;padding:0 16px}}header,section{{background:#fff;border:1px solid #e2e8e3;border-radius:22px;padding:22px;margin-bottom:14px}}.brand{{color:#167344;font-weight:800;letter-spacing:2px;font-size:12px}}h1{{font-size:26px;margin:10px 0 4px}}.muted{{color:#64746a;font-size:14px}}.status{{display:inline-block;background:#e8f5ec;color:#17643a;padding:8px 12px;border-radius:99px;font-weight:700;text-transform:capitalize}}iframe{{width:100%;height:280px;border:0;border-radius:16px;margin-top:16px}}.row{{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #edf0ed}}.row:last-child{{border:0}}#error{{color:#a12626}}</style>
<main><header><div class="brand">ACHABA · TRIP SHARING</div><h1>Shared ride status</h1><p class="muted">This page refreshes automatically while the trip is active.</p><div id="status" class="status">Loading</div></header><section><div class="row"><span>Ride</span><strong id="ride">—</strong></div><div class="row"><span>Rider</span><strong id="rider">Finding a rider</strong></div><div class="row"><span>Bike</span><strong id="bike">—</strong></div><div class="row"><span>Fare</span><strong id="fare">—</strong></div><div class="row"><span>Distance</span><strong id="distance">—</strong></div><iframe id="map" title="Trip map" loading="lazy"></iframe><p id="updated" class="muted"></p><p id="error"></p></section></main>
<script>const base=location.pathname.replace(/\\/$/,"");async function refresh(){{try{{const r=await fetch(base+"/data/");if(!r.ok)throw new Error(r.status===404?"This trip link was revoked or is no longer available.":"Unable to refresh trip status.");const d=await r.json();document.querySelector("#status").textContent=d.status;document.querySelector("#ride").textContent="#"+d.ride_id;document.querySelector("#rider").textContent=d.rider?.phone_number||"Not assigned yet";document.querySelector("#bike").textContent=d.rider?.bike_number||"—";document.querySelector("#fare").textContent="₦"+d.fare;document.querySelector("#distance").textContent=Number(d.distance_km).toFixed(1)+" km";document.querySelector("#updated").textContent="Updated "+new Date(d.updated_at).toLocaleTimeString();document.querySelector("#map").src="https://www.openstreetmap.org/export/embed.html?bbox="+[d.pickup.longitude,d.destination.longitude].sort((a,b)=>a-b)[0]+"%2C"+[d.pickup.latitude,d.destination.latitude].sort((a,b)=>a-b)[0]+"%2C"+[d.pickup.longitude,d.destination.longitude].sort((a,b)=>a-b)[1]+"%2C"+[d.pickup.latitude,d.destination.latitude].sort((a,b)=>a-b)[1]+"&layer=mapnik&marker="+d.pickup.latitude+"%2C"+d.pickup.longitude;document.querySelector("#error").textContent=""}}catch(e){{document.querySelector("#error").textContent=e.message}}}}refresh();setInterval(refresh,10000);</script></html>'''
        return HttpResponse(page, content_type="text/html; charset=utf-8")


class PublicRideShareDataView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, token):
        share = get_object_or_404(RideShare.objects.select_related("ride", "ride__rider__rider_profile"), token=token, revoked_at__isnull=True)
        ride = share.ride
        return Response({
            "ride_id": ride.id, "status": ride.status, "fare": ride.fare,
            "distance_km": ride.distance_km,
            "pickup": {"latitude": ride.pickup_lat, "longitude": ride.pickup_lng},
            "destination": {"latitude": ride.destination_lat, "longitude": ride.destination_lng},
            "rider": ({"phone_number": ride.rider.phone_number, "bike_number": ride.rider.rider_profile.bike_number} if ride.rider else None),
            "updated_at": ride.updated_at,
        })


class RideRatingView(APIView):
    permission_classes = [IsCustomer]

    def post(self, request, ride_id):
        ride = get_object_or_404(Ride, id=ride_id, user=request.user)
        if ride.status != Ride.Status.COMPLETED:
            return Response({"detail": "Only completed rides can be rated."}, status=status.HTTP_400_BAD_REQUEST)
        if ride.rating is not None:
            return Response({"detail": "This ride has already been rated."}, status=status.HTTP_400_BAD_REQUEST)
        rating = request.data.get("rating")
        if isinstance(rating, bool) or not isinstance(rating, int) or not 1 <= rating <= 5:
            return Response({"rating": ["Choose a rating from 1 to 5 stars."]}, status=status.HTTP_400_BAD_REQUEST)
        ride.rating = rating
        ride.save(update_fields=["rating", "updated_at"])
        if ride.rider_id:
            average = Ride.objects.filter(rider_id=ride.rider_id, status=Ride.Status.COMPLETED, rating__isnull=False).aggregate(value=Avg("rating"))["value"]
            profile = getattr(ride.rider, "rider_profile", None)
            if profile and average is not None:
                profile.rating = average
                profile.save(update_fields=["rating"])
        return Response(RideSerializer(ride).data)


class RideCancelView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, ride_id):
        reason = str(request.data.get("reason", "")).strip()
        if not reason or len(reason) > 250:
            return Response({"reason": ["Enter a cancellation reason (up to 250 characters)."]}, status=status.HTTP_400_BAD_REQUEST)
        with transaction.atomic():
            ride = get_object_or_404(Ride.objects.select_for_update(), id=ride_id)
            if request.user.role == User.Role.CUSTOMER:
                if ride.user_id != request.user.id:
                    raise PermissionDenied("Only the customer who booked this ride can cancel it")
            elif request.user.role == User.Role.RIDER:
                if ride.rider_id != request.user.id:
                    raise PermissionDenied("Only the assigned rider can decline this ride")
            else:
                raise PermissionDenied("This account cannot cancel rides")
            if ride.status not in (Ride.Status.REQUESTED, Ride.Status.ACCEPTED):
                return Response({"detail": "This ride can no longer be cancelled."}, status=status.HTTP_400_BAD_REQUEST)
            ride.status = Ride.Status.CANCELLED
            ride.cancelled_by = request.user
            ride.cancellation_reason = reason
            ride.save(update_fields=["status", "cancelled_by", "cancellation_reason", "updated_at"])
        publish_ride_update(f"ride-{ride.id}", {"event": "ride_cancelled", "status": ride.status, "reason": reason})
        if ride.rider_id:
            publish_ride_update(f"rider-{ride.rider_id}", {"event": "ride_cancelled", "ride_id": ride.id, "status": ride.status})
            if request.user != ride.rider:
                send_user_push(ride.rider, "Ride cancelled", "The customer cancelled this ride.", {"ride_id": ride.id, "status": ride.status})
        if request.user != ride.user:
            send_user_push(ride.user, "Ride cancelled", "Your rider declined this ride.", {"ride_id": ride.id, "status": ride.status})
        return Response({"ride": RideSerializer(ride).data})


class RideCashPaymentConfirmView(APIView):
    permission_classes = [IsCustomer]

    def post(self, request, ride_id):
        ride = get_object_or_404(Ride, id=ride_id, user=request.user)
        if ride.status != Ride.Status.COMPLETED:
            return Response({"detail": "Payment can only be confirmed after ride completion."}, status=status.HTTP_400_BAD_REQUEST)
        if ride.payment_status == "paid":
            return Response(RideSerializer(ride).data)
        ride.payment_status = "paid"
        ride.paid_at = timezone.now()
        ride.save(update_fields=["payment_status", "paid_at", "updated_at"])
        return Response(RideSerializer(ride).data)
