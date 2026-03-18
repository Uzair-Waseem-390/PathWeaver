from django.contrib import admin
from django.urls import path, include
from django.http import HttpResponse
from django.conf import settings
from django.conf.urls.static import static

def root(request):
    return HttpResponse("hello jee")


urlpatterns = [
    path('admin/', admin.site.urls),
    path('', root, name="root"),
    path('api/auth/', include('user.urls')),
    path('api/resumes/', include('resume.urls')),
    path('api/jobs/', include('jobs.urls')),
    path('api/mailer/', include('mailer.urls')),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
