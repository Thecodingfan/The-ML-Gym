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
        except Exception as e:
            print(f"CSV read error: {e}")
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
    features = request.session.get("dataset_columns")
    if features:
        context = {
            "features": features
        }

        if request.method == "POST":
            selected_features = request.POST.getlist("selected_features")
            if selected_features:
                request.session["selected_features"] = selected_features
                return redirect("targets")
            else:
                context["error"] = "Select at least one feature."

            for i in selected_features:
                print(i)
        return render(request, "features.html", context)
    return render(request, "features.html", {
        "error": "Upload a file first!"
    })
def targets(request):
    columns = request.session.get("dataset_columns", [])

    if request.method == "POST":
        target = (request.POST.get("target") or "").strip()
        selected_features = [str(value).strip() for value in request.session.get("selected_features", [])]

        if not target:
            return render(request, "target.html", {
                "columns": columns,
                "error": "Please select a target column."
            })

        if target in selected_features:
            return render(request, "target.html", {
                "columns": columns,
                "error": "You cannot select a target column which is also a feature column"
            })

        request.session["targets"] = target
        print(target)
        return redirect("modelcustomization")

    return render(request, "target.html", {
        "columns": columns
    })
def modelcust(request):
    if request.method=="post":
        modeltype=request.POST.get("modeltype")
        request.session["modeltype"]=modeltype
        if modeltype=="XGBoost":
            return redirect("xgboost")
        elif modeltype=="Random Forest":
            return redirect("rf")
        else:
            return redirect("dectree")
    else:
        return render(request,"modelcust.html")
def rf(request):
    if request.method == "POST":
        n_estimators = (request.POST.get("n_estimators") or "").strip()
        max_depth = (request.POST.get("max_depth") or "").strip()
        if n_estimators and not n_estimators.isdigit():
            return render(request, "rf.html", {
                "error": "n_estimators must be numeric."
            })
        if max_depth and not max_depth.isdigit():
            return render(request, "rf.html", {
                "error": "max_depth must be numeric."
            })
        request.session["n_estimators"] = n_estimators
        request.session["max_depth"] = max_depth
        request.session["problem"] = request.POST.get("regclas")
        return redirect("training")
    else:
        return render(request, "rf.html")