from django.urls import path

from .views import (
    NearbyRidersView,
    RideAcceptView,
    RideCompleteView,
    RideHistoryView,
    RideMessagesView,
    RideShareView,
    RideRatingView,
    RideCancelView,
    RideEstimateView,
    RideCashPaymentConfirmView,
    PublicRideShareView,
    PublicRideShareDataView,
    RideRequestView,
    RideStartView,
)


urlpatterns = [
    path("request/", RideRequestView.as_view(), name="ride-request"),
    path("estimate/", RideEstimateView.as_view(), name="ride-estimate"),
    path("nearby-riders/", NearbyRidersView.as_view(), name="nearby-riders"),
    path("accept/", RideAcceptView.as_view(), name="ride-accept"),
    path("start/", RideStartView.as_view(), name="ride-start"),
    path("complete/", RideCompleteView.as_view(), name="ride-complete"),
    path("history/", RideHistoryView.as_view(), name="ride-history"),
    path("<int:ride_id>/messages/", RideMessagesView.as_view(), name="ride-messages"),
    path("<int:ride_id>/share/", RideShareView.as_view(), name="ride-share"),
    path("<int:ride_id>/rating/", RideRatingView.as_view(), name="ride-rating"),
    path("<int:ride_id>/cancel/", RideCancelView.as_view(), name="ride-cancel"),
    path("<int:ride_id>/payment/confirm-cash/", RideCashPaymentConfirmView.as_view(), name="ride-payment-confirm-cash"),
    path("shared/<uuid:token>/data/", PublicRideShareDataView.as_view(), name="public-ride-share-data"),
    path("shared/<uuid:token>/", PublicRideShareView.as_view(), name="public-ride-share"),
]
