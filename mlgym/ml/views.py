from django.shortcuts import render, redirect
import pandas as pd
# Create your views here.
def index(request):
    return render(request, "index.html")
def aboutdis(request):
    return render(request, 'about.html')
def faqs(request):
    return render(request,'faqs.html')
def training(request):
    if request.method=="POST":
        file=request.FILES.get("file")
        if not file:
            return render(request,"upload.html",{
                "error":"No file uploaded!"
            })
        try:
            df=pd.read_csv(file,dtype="str")
        except Exception:
            print(Exception)
            return render(request,"upload.html",{
                "error":"Invalid CSV"
            })
        request.session['dataset_columns'] = df.columns.tolist()
        request.session['dataset_rows'] = len(df)
        request.session['dataset_preview'] = df.head(5).to_dict()
        print(request.session['dataset_columns'])
        print(request.session['dataset_rows'])
        print(request.session['dataset_preview'])
        return redirect("features")
    else:
        return render(request, 'upload.html')
def traintut(request):
    return render(request,'traintut.html')
def features(request):
    if request.method=="POST":
        features=request.session['dataset_columns']
        return render(request, 'features.html', {
            "features":features
        })
    else:
        error=None
        return render(request,"features.html",
            {
                "errors":error
            })
