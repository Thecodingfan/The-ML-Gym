from django.shortcuts import render

# Create your views here.
def index(request):
    return render(request, "index.html")
def aboutdis(request):
    return render(request, 'about.html')
def faqs(request):
    return render(request,'faqs.html')
def training(request):
    return render(request, 'upload.html')
def traintut(request):
    return render(request,'traintut.html')