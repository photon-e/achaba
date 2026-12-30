import json
import urllib.request

from apps.accounts.models import DevicePushToken


EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"


def send_user_push(user, title: str, body: str, data: dict | None = None):
    if user is None:
        return
    tokens = list(DevicePushToken.objects.filter(user=user).values_list("token", flat=True))
    for token in tokens:
        payload = json.dumps({"to": token, "title": title, "body": body, "sound": "default", "priority": "high", "data": data or {}}).encode()
        request = urllib.request.Request(EXPO_PUSH_URL, data=payload, headers={"Content-Type": "application/json", "Accept": "application/json"}, method="POST")
        try:
            with urllib.request.urlopen(request, timeout=5) as response:
                response.read()
        except Exception:
            # Notification delivery must not fail a ride lifecycle action.
            continue
