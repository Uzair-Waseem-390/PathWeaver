from django.contrib import admin
from django.urls import path, include
from django.http import HttpResponse
from django.conf import settings
from django.conf.urls.static import static
from rest_framework_simplejwt.views import TokenRefreshView


def root(request):
    return HttpResponse("hello jee")

urlpatterns = [
    path('admin/', admin.site.urls),
    path('', root, name='root'),
    path('api/auth/', include('user.urls')),
    path('api/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)