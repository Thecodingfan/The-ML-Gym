document.addEventListener("DOMContentLoaded", () => {
  const APP_STATE = {};
  const URL_KEYS = [
    'theme',
    'dataset_filename',
    'selected_target',
    'selected_features',
    'selected_model',
    'selected_task'
  ];
  const ALL_KEYS = [...URL_KEYS, 'dataset_headers', 'dataset_raw_content'];
  const idb = {
    dbName: 'MLGymDB',
    storeName: 'kv',
    getDB() {
      return new Promise((resolve) => {
        if (!window.indexedDB) return resolve(null);
        const req = indexedDB.open(this.dbName, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(this.storeName);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      });
    },
    async get(key) {
      const db = await this.getDB();
      if (!db) return null;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(this.storeName, 'readonly');
          const req = tx.objectStore(this.storeName).get(key);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => resolve(null);
        } catch (e) {
          resolve(null);
        }
      });
    },
    async set(key, val) {
      const db = await this.getDB();
      if (!db) return;
      try {
        const tx = db.transaction(this.storeName, 'readwrite');
        tx.objectStore(this.storeName).put(val, key);
      } catch (e) {}
    },
    async remove(key) {
      const db = await this.getDB();
      if (!db) return;
      try {
        const tx = db.transaction(this.storeName, 'readwrite');
        tx.objectStore(this.storeName).delete(key);
      } catch (e) {}
    }
  };
  function parseJSONSafe(val) {
    if (!val) return null;
    if (typeof val === 'object') return val;
    try {
      let parsed = JSON.parse(val);
      if (typeof parsed === 'string') parsed = JSON.parse(parsed);
      return parsed;
    } catch (e) {
      return val;
    }
  }
  function getAppStorage(key) {
    if (APP_STATE[key] !== undefined && APP_STATE[key] !== null && APP_STATE[key] !== "") {
      return typeof APP_STATE[key] === 'object'
        ? JSON.stringify(APP_STATE[key])
        : String(APP_STATE[key]);
    }
    try {
      const val = localStorage.getItem(key) || sessionStorage.getItem(key);
      if (val !== null && val !== undefined && val !== "") return val;
    } catch (e) {}
    return null;
  }
  async function setAppStorage(key, val) {
    const stringVal = typeof val === 'object' ? JSON.stringify(val) : String(val);
    APP_STATE[key] = stringVal;
    await idb.set(key, stringVal);
    if (key !== 'dataset_raw_content') {
      try { localStorage.setItem(key, stringVal); } catch (e) {}
      try { sessionStorage.setItem(key, stringVal); } catch (e) {}
    }
    try {
      let data = {};
      if (window.name) {
        try { data = JSON.parse(window.name); } catch (e) {}
      }
      if (key !== 'dataset_raw_content' || stringVal.length < 500000) {
        data[key] = stringVal;
        window.name = JSON.stringify(data);
      }
    } catch (e) {}
  }
  async function removeAppStorage(key) {
    delete APP_STATE[key];
    await idb.remove(key);
    try { localStorage.removeItem(key); } catch (e) {}
    try { sessionStorage.removeItem(key); } catch (e) {}
    try {
      if (window.name) {
        let data = JSON.parse(window.name);
        delete data[key];
        window.name = JSON.stringify(data);
      }
    } catch (e) {}
  }
  async function initAppState() {
    for (const k of ALL_KEYS) {
      try {
        const lVal = localStorage.getItem(k);
        if (lVal !== null && lVal !== undefined && lVal !== "") {
          APP_STATE[k] = lVal;
        }
      } catch (e) {}
      try {
        const sVal = sessionStorage.getItem(k);
        if (sVal !== null && sVal !== undefined && sVal !== "" && !APP_STATE[k]) {
          APP_STATE[k] = sVal;
        }
      } catch (e) {}
      const idbVal = await idb.get(k);
      if (idbVal !== null && idbVal !== undefined && idbVal !== "" && !APP_STATE[k]) {
        APP_STATE[k] = idbVal;
      }
    }
    try {
      if (window.name) {
        const parsed = JSON.parse(window.name);
        if (parsed && typeof parsed === 'object') {
          Object.keys(parsed).forEach(k => {
            if (parsed[k] && !APP_STATE[k]) APP_STATE[k] = parsed[k];
          });
        }
      }
    } catch (e) {}
    try {
      const urlParams = new URLSearchParams(window.location.search);
      urlParams.forEach((val, key) => {
        if (val && val.trim() !== "" && key !== 'dataset_raw_content') {
          APP_STATE[key] = val;
        }
      });
    } catch (e) {}
    initTheme();
  }
  const toggleSwitch = document.getElementById("dark-toggle");
  const text = document.getElementById("switch-label");
  function applyTheme(theme) {
    if (theme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
      if (toggleSwitch) toggleSwitch.checked = true;
      if (text) text.textContent = "Dark Mode";
    } else {
      document.documentElement.removeAttribute('data-theme');
      if (toggleSwitch) toggleSwitch.checked = false;
      if (text) text.textContent = "Light Mode";
    }
  }
  function initTheme() {
    const storedTheme = getAppStorage('theme');
    if (storedTheme === 'dark' || storedTheme === 'light') {
      applyTheme(storedTheme);
    } else {
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      applyTheme(isDark ? 'dark' : 'light');
    }
  }
  if (toggleSwitch) {
    toggleSwitch.addEventListener('change', function () {
      const newTheme = this.checked ? 'dark' : 'light';
      applyTheme(newTheme);
      setAppStorage('theme', newTheme);
    });
  }
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a');
    if (!link) return;
    if (
      link.hasAttribute('download') ||
      (link.href && link.href.startsWith('blob:'))
    ) {
      return;
    }
    const href = link.getAttribute('href');
    if (
      href &&
      !href.startsWith('#') &&
      !href.startsWith('http://') &&
      !href.startsWith('https://') &&
      !href.startsWith('javascript:')
    ) {
      try {
        const url = new URL(link.href, window.location.href);
        URL_KEYS.forEach(k => {
          const val = getAppStorage(k);
          if (val && !url.searchParams.has(k)) {
            url.searchParams.set(k, val);
          }
        });
        link.href = url.toString();
      } catch (err) {}
    }
  });
  const customSelects = document.querySelectorAll('.custom-select');
  if (customSelects.length > 0) {
    customSelects.forEach(selectWrapper => {
      const selectBox = selectWrapper.querySelector('.select-box');
      const selectedLabel =
        selectWrapper.querySelector('.selected-label') ||
        selectWrapper.querySelector('#selected-label');
      const options = selectWrapper.querySelectorAll('.option');
      if (selectBox) {
        selectBox.addEventListener('click', (e) => {
          e.stopPropagation();
          customSelects.forEach(other => {
            if (other !== selectWrapper) {
              other.classList.remove('open');
            }
          });
          selectWrapper.classList.toggle('open');
        });
      }
      options.forEach(option => {
        option.addEventListener('click', () => {
          const value = option.getAttribute('data-value');
          const optionText = option.querySelector('span').innerText;
          if (selectedLabel) {
            selectedLabel.innerText = optionText;
          }
          if (
            selectWrapper.id === 'model-select' ||
            selectWrapper.parentElement.id === 'modparams'
          ) {
            const modelInput = document.getElementById('model-input');
            if (modelInput && selectWrapper.id === 'model-select') {
              modelInput.value = value;
            }
          }
          if (selectWrapper.id === 'task-select') {
            const taskInput = document.getElementById('task-input');
            if (taskInput) {
              taskInput.value = value;
            }
          }
          if (!selectWrapper.id && !document.getElementById('model-select')) {
            const fallbackInput = document.getElementById('model-input');
            if (fallbackInput) {
              fallbackInput.value = value;
            }
          }
          selectWrapper.classList.remove('open');
        });
      });
    });
    document.addEventListener('click', (e) => {
      customSelects.forEach(selectWrapper => {
        if (!selectWrapper.contains(e.target)) {
          selectWrapper.classList.remove('open');
        }
      });
    });
  }
  const modParamsForm = document.getElementById("modparams");
  if (modParamsForm) {
    const savedModel = getAppStorage("selected_model");
    const savedTask = getAppStorage("selected_task");
    if (savedModel) {
      const modelInput = document.getElementById('model-input');
      if (modelInput) {
        modelInput.value = savedModel;
      }
    }
    if (savedTask) {
      const taskInput = document.getElementById('task-input');
      if (taskInput) {
        taskInput.value = savedTask;
      }
    }
    modParamsForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      const modelInput = document.getElementById('model-input');
      const taskInput = document.getElementById('task-input');
      const selectedModel = modelInput ? modelInput.value : '';
      const selectedTask = taskInput ? taskInput.value : '';
      await setAppStorage("selected_model", selectedModel);
      if (selectedTask) {
        await setAppStorage("selected_task", selectedTask);
      }
      const successHref = `success.html`;
      const successMsg = document.getElementById("success-message");
      if (successMsg) {
        successMsg.style.color = "green";
        successMsg.innerHTML =
          `Model configuration saved: <strong>${selectedModel}</strong> (${selectedTask})!<br><br>` +
          `<a href="${successHref}" style="display: inline-block; padding: 10px 18px; background-color: #2196F3; color: white; border-radius: 4px; text-decoration: none; font-weight: bold;">Proceed to Export</a>`;
      }
    });
  }
  const uploadForm = document.getElementById("uploadform");
  const fileInput = document.getElementById("myfile");
  const successMsg = document.getElementById("success-message");
  async function processCSVFile(file) {
    if (!file) return;
    await setAppStorage("dataset_filename", file.name);
    const reader = new FileReader();
    reader.onload = async function (e) {
      let fileContent = e.target.result;
      if (!fileContent || fileContent.trim() === "") {
        if (successMsg) {
          successMsg.innerHTML = '<span style="color:#ff4d4d;">Selected file is empty!</span>';
        }
        return;
      }
      if (fileContent.charCodeAt(0) === 0xFEFF) {
        fileContent = fileContent.slice(1);
      }
      await idb.set("dataset_raw_content", fileContent);
      APP_STATE["dataset_raw_content"] = fileContent;
      const lines = fileContent.split(/\r?\n/).filter(line => line.trim().length > 0);
      if (lines.length > 0) {
        const firstLine = lines[0].trim();
        let delimiter = ',';
        if (firstLine.includes(';') && !firstLine.includes(',')) {
          delimiter = ';';
        } else if (firstLine.includes('\t') && !firstLine.includes(',')) {
          delimiter = '\t';
        } else if (firstLine.includes('|') && !firstLine.includes(',')) {
          delimiter = '|';
        }
        const headers = firstLine.split(delimiter).map(h => h.trim().replace(/^["']|["']$/g, '').trim()).filter(h => h.length > 0);
        if (headers.length > 0) {
          await setAppStorage("dataset_headers", JSON.stringify(headers));
          if (successMsg) {
            successMsg.style.color = "green";
            successMsg.innerHTML =
              `Successfully uploaded <strong>${file.name}</strong> (${headers.length} columns detected)!<br><br>` +
              `<a href="select.html" style="display: inline-block; padding: 10px 18px; background-color: #2196F3; color: white; border-radius: 4px; text-decoration: none; font-weight: bold;">Proceed to Column Selection </a>`;
          }
        } else if (successMsg) {
          successMsg.innerHTML = '<span style="color:#ff4d4d;">Could not parse columns from CSV file.</span>';
        }
      } else if (successMsg) {
        successMsg.innerHTML = '<span style="color:#ff4d4d;">Could not parse columns from CSV file.</span>';
      }
    };
    reader.readAsText(file);
  }
  async function loadDemoData() {
    const demoHeaders = ["Age", "Income", "Education_Level", "Credit_Score", "Purchased"];
    const demoCsv =
      "Age,Income,Education_Level,Credit_Score,Purchased\n" +
      "25,50000,Bachelors,650,1\n" +
      "30,80000,Masters,720,1\n" +
      "45,120000,PhD,780,0\n" +
      "22,32000,HighSchool,580,0\n" +
      "35,95000,Bachelors,710,1";
    await setAppStorage("dataset_headers", JSON.stringify(demoHeaders));
    await setAppStorage("dataset_filename", "sample_housing_dataset.csv");
    await idb.set("dataset_raw_content", demoCsv);
    APP_STATE["dataset_raw_content"] = demoCsv;
    return {
      headers: demoHeaders,
      filename: "sample_housing_dataset.csv"
    };
  }
  if (uploadForm && fileInput) {
    function updateDatasetStatus() {
      const existingFile = getAppStorage("dataset_filename");
      const rawHeaders = getAppStorage("dataset_headers");
      if (existingFile && rawHeaders && successMsg) {
        try {
          const hList = parseJSONSafe(rawHeaders);
          if (Array.isArray(hList)) {
            successMsg.style.color = "green";
            successMsg.innerHTML =
              `Active dataset: <strong>${existingFile}</strong> (${hList.length} columns detected).<br><br>` +
              `<a href="select.html" style="display: inline-block; padding: 10px 18px; background-color: #2196F3; color: white; border-radius: 4px; text-decoration: none; font-weight: bold;">Proceed to Column Selection</a> ` +
              `<span style="margin-left:10px;font-size:14px;">(<a href="#" id="clear-dataset-btn" style="color:#ff4d4d;text-decoration:underline;">Clear dataset</a>)</span>`;
            const clearBtn = document.getElementById("clear-dataset-btn");
            if (clearBtn) {
              clearBtn.addEventListener("click", async function(e) {
                e.preventDefault();
                await removeAppStorage("dataset_filename");
                await removeAppStorage("dataset_headers");
                await removeAppStorage("dataset_raw_content");
                await removeAppStorage("selected_target");
                await removeAppStorage("selected_features");
                fileInput.value = "";
                successMsg.innerHTML = '<span style="color:#888;">Dataset cleared. Please choose a CSV file.</span>';
              });
            }
          }
        } catch (e) {}
      }
    }
    updateDatasetStatus();
    const sampleBtn = document.getElementById("load-sample-btn");
    if (sampleBtn) {
      sampleBtn.addEventListener("click", async function(e) {
        e.preventDefault();
        const demo = await loadDemoData();
        if (successMsg) {
          successMsg.style.color = "green";
          successMsg.innerHTML =
            `Loaded Sample Dataset: <strong>${demo.filename}</strong> (${demo.headers.length} columns detected)!<br><br>` +
            `<a href="select.html" style="display: inline-block; padding: 10px 18px; background-color: #2196F3; color: white; border-radius: 4px; text-decoration: none; font-weight: bold;">Proceed to Column Selection</a>`;
        }
      });
    }
    fileInput.addEventListener("change", async function() {
      if (fileInput.files && fileInput.files.length > 0) {
        await setAppStorage("dataset_filename", fileInput.files[0].name);
        await processCSVFile(fileInput.files[0]);
      }
    });
    uploadForm.addEventListener("submit", async function(event) {
      event.preventDefault();
      if (!fileInput.files || fileInput.files.length === 0) {
        alert("Please select a CSV file first!");
        return;
      }
      await setAppStorage("dataset_filename", fileInput.files[0].name);
      await processCSVFile(fileInput.files[0]);
    });
  }
  const columnForm = document.getElementById("columnform");
  const targetSelect = document.getElementById("target-select");
  const featuresContainer = document.getElementById("features-container");
  function renderColumns() {
    if (!columnForm || !targetSelect || !featuresContainer) {
      return;
    }
    const rawHeaders = getAppStorage("dataset_headers");
    const headers = parseJSONSafe(rawHeaders);
    if (!Array.isArray(headers) || headers.length === 0) {
      featuresContainer.innerHTML = '<p style="color:#ff4d4d;font-weight:bold;">No active dataset found. Please <a href="upload.html">upload a CSV file first</a>.</p>';
      targetSelect.innerHTML = '<option value="">-- No Columns Available --</option>';
      return;
    }
    const savedTarget = getAppStorage("selected_target");
    const savedFeatures = parseJSONSafe(getAppStorage("selected_features")) || [];
    targetSelect.innerHTML = '<option value="">-- Select Target --</option>';
    featuresContainer.innerHTML = "";
    headers.forEach((header, index) => {
      const option = document.createElement("option");
      option.value = header;
      option.textContent = header;
      if (savedTarget === header) {
        option.selected = true;
      }
      targetSelect.appendChild(option);
      const div = document.createElement("div");
      div.className = "checkbox-item";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.name = "features";
      checkbox.value = header;
      checkbox.id = `feature-${index}`;
      if (Array.isArray(savedFeatures) && savedFeatures.includes(header)) {
        checkbox.checked = true;
      }
      const label = document.createElement("label");
      label.htmlFor = `feature-${index}`;
      label.textContent = header;
      div.appendChild(checkbox);
      div.appendChild(label);
      featuresContainer.appendChild(div);
    });
  }
  if (columnForm && targetSelect && featuresContainer) {
    columnForm.addEventListener("submit", async function(event) {
      event.preventDefault();
      const selectedTarget = targetSelect.value;
      const selectedFeatures = Array.from(document.querySelectorAll('input[name="features"]:checked')).map(cb => cb.value);
      if (!selectedTarget) {
        alert("Please select a target column!");
        return;
      }
      if (selectedFeatures.length === 0) {
        alert("Please select at least one feature column!");
        return;
      }
      if (selectedFeatures.includes(selectedTarget)) {
        alert("Target column cannot also be selected as a feature!");
        return;
      }
      await setAppStorage("selected_target", selectedTarget);
      await setAppStorage("selected_features", JSON.stringify(selectedFeatures));
      const modHref = `modparams.html`;
      const successMsg = document.getElementById("success-message");
      if (successMsg) {
        successMsg.style.color = "green";
        successMsg.innerHTML =
          `Selection saved!<br><br>` +
          `<a href="${modHref}" style="display: inline-block; padding: 10px 18px; background-color: #2196F3; color: white; border-radius: 4px; text-decoration: none; font-weight: bold;">Proceed to Model Options</a>`;
      }
    });
  }
  async function buildPythonCode() {
    let rawFilename = getAppStorage("dataset_filename");
    let filename = parseJSONSafe(rawFilename);
    if (typeof filename !== 'string' || !filename.trim()) {
      filename = "dataset.csv";
    } else {
      filename = filename.trim().replace(/^["']|["']$/g, "");
    }
    let rawHeaders = getAppStorage("dataset_headers") || await idb.get("dataset_headers");
    let parsedHeaders = parseJSONSafe(rawHeaders) || [];
    let target = getAppStorage("selected_target") || await idb.get("selected_target");
    if (typeof target === 'string') {
      target = target.replace(/^["']|["']$/g, "");
    }
    if (!target && parsedHeaders.length > 0) {
      target = parsedHeaders[parsedHeaders.length - 1];
    }
    let features = parseJSONSafe(getAppStorage("selected_features")) || parseJSONSafe(await idb.get("selected_features"));
    if (!Array.isArray(features) || features.length === 0) {
      if (Array.isArray(parsedHeaders) && parsedHeaders.length > 0) {
        features = parsedHeaders.filter(h => h !== target);
      }
    }
    if (!target) target = "target";
    if (!Array.isArray(features) || features.length === 0) {
      features = ["feature_1", "feature_2"];
    }
    const model = (getAppStorage("selected_model") || "random forest").toLowerCase();
    const task = (getAppStorage("selected_task") || "classification").toLowerCase();
    let modelImport = "";
    let modelInit = "";
    let modelSaveCode = "";
    let usePipeline = false;
    let isTensorFlow = false;
    if (model.includes("xgboost")) {
      modelImport = "import xgboost as xgb";
      modelInit = task === "regression"
        ? "model = xgb.XGBRegressor(n_estimators=100, max_depth=6, random_state=42)"
        : "model = xgb.XGBClassifier(n_estimators=100, max_depth=6, random_state=42)";
      usePipeline = true;
      modelSaveCode = "joblib.dump(pipeline, 'ml_gym_model.pkl')\nprint('Saved fitted preprocessing pipeline and model to ml_gym_model.pkl')";
    } else if (model.includes("svm")) {
      modelImport = task === "regression" ? "from sklearn.svm import SVR" : "from sklearn.svm import SVC";
      modelInit = task === "regression" ? "model = SVR()" : "model = SVC()";
      usePipeline = true;
      modelSaveCode = "joblib.dump(pipeline, 'ml_gym_model.pkl')\nprint('Saved fitted preprocessing pipeline and model to ml_gym_model.pkl')";
    } else if (model.includes("tensorflow") || model.includes("keras") || model.includes("neural")) {
      modelSaveCode = "joblib.dump(preprocessor, 'ml_gym_preprocessor.pkl')\nmodel.save('ml_gym_model.keras')\nprint('Saved fitted preprocessing pipeline to ml_gym_preprocessor.pkl')\nprint('Saved trained TensorFlow model to ml_gym_model.keras')";
      modelImport = "import tensorflow as tf\nfrom tensorflow.keras.models import Sequential\nfrom tensorflow.keras.layers import Dense";
      isTensorFlow = true;
      if (task === "regression") {
        modelInit = `model = Sequential([
    Dense(64, activation='relu', input_shape=(X_train_processed.shape[1],)),
    Dense(32, activation='relu'),
    Dense(1)
])
model.compile(optimizer='adam', loss='mse', metrics=['mae'])`;
      } else {
        modelInit = `model = Sequential([
    Dense(64, activation='relu', input_shape=(X_train_processed.shape[1],)),
    Dense(32, activation='relu'),
    Dense(1, activation='sigmoid')
])
model.compile(optimizer='adam', loss='binary_crossentropy', metrics=['accuracy'])`;
      }
    } else {
      modelImport = task === "regression" ? "from sklearn.ensemble import RandomForestRegressor" : "from sklearn.ensemble import RandomForestClassifier";
      modelInit = task === "regression"
        ? "model = RandomForestRegressor(n_estimators=100, max_depth=15, max_samples=0.8, n_jobs=-1, random_state=42)"
        : "model = RandomForestClassifier(n_estimators=100, max_depth=15, max_samples=0.8, n_jobs=-1, random_state=42)";
      usePipeline = true;
      modelSaveCode = "joblib.dump(pipeline, 'ml_gym_model.pkl')\nprint('Saved fitted preprocessing pipeline and model to ml_gym_model.pkl')";
    }
    const metricsImport = task === 'regression' ? 'mean_squared_error, r2_score' : 'accuracy_score, classification_report';
    const featureProcessingCode = isTensorFlow ? `numeric_cols = X.select_dtypes(include=[np.number]).columns.tolist()
categorical_cols = X.select_dtypes(include=['object', 'category']).columns.tolist()
numeric_transformer = Pipeline([("imputer", SimpleImputer(strategy="mean"))])
categorical_transformer = Pipeline([
    ("imputer", SimpleImputer(strategy="most_frequent")),
    ("encoder", OrdinalEncoder(handle_unknown="use_encoded_value", unknown_value=-1))
])
preprocessor = ColumnTransformer([
    ("num", numeric_transformer, numeric_cols),
    ("cat", categorical_transformer, categorical_cols)
])
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
X_train_processed = preprocessor.fit_transform(X_train)
X_test_processed = preprocessor.transform(X_test)
${modelInit}
${modelImport.includes("tensorflow") ? "model.fit(X_train_processed, y_train, epochs=20, batch_size=32, validation_split=0.1)" : ""}
` : `numeric_cols = X.select_dtypes(include=[np.number]).columns.tolist()
categorical_cols = X.select_dtypes(include=['object', 'category']).columns.tolist()
numeric_transformer = Pipeline([("imputer", SimpleImputer(strategy="mean"))])
categorical_transformer = Pipeline([
    ("imputer", SimpleImputer(strategy="most_frequent")),
    ("encoder", OrdinalEncoder(handle_unknown="use_encoded_value", unknown_value=-1))
])
preprocessor = ColumnTransformer([
    ("num", numeric_transformer, numeric_cols),
    ("cat", categorical_transformer, categorical_cols)
])
${modelInit}
pipeline = Pipeline([("preprocessor", preprocessor), ("model", model)])
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
pipeline.fit(X_train, y_train)
`;
    const evalPrediction = isTensorFlow
      ? (task !== 'regression' ? '(model.predict(X_test_processed) > 0.5).astype(int).ravel()' : 'model.predict(X_test_processed).ravel()')
      : 'pipeline.predict(X_test)';
    const evaluationCode = task === 'regression'
      ? `print("MSE:", mean_squared_error(y_test, y_pred))\nprint("R2 Score:", r2_score(y_test, y_pred))`
      : `print("Accuracy:", accuracy_score(y_test, y_pred))\nprint(classification_report(y_test, y_pred))`;
    return `import pandas as pd
import numpy as np
import os
import glob
import joblib
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import OrdinalEncoder, LabelEncoder
from sklearn.impute import SimpleImputer
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.metrics import ${metricsImport}
${modelImport}
filename = '${filename}'
df = None
if os.path.exists(filename):
    df = pd.read_csv(filename)
if df is None:
    kaggle_matches = glob.glob(f'/kaggle/input/**/{filename}', recursive=True)
    if kaggle_matches:
        filename = kaggle_matches[0]
        df = pd.read_csv(filename)
if df is None:
    try:
        from google.colab import files
        print(f"File '{filename}' not found locally or in Kaggle paths. Please upload '{filename}':")
        uploaded = files.upload()
        if uploaded:
            uploaded_name = list(uploaded.keys())[0]
            df = pd.read_csv(uploaded_name)
    except ImportError:
        pass
if df is None:
    raise FileNotFoundError(f"Could not locate '{filename}'. Please place '{filename}' in your workspace directory or attach it in Kaggle/Colab.")
feature_cols = ${JSON.stringify(features)}
target_col = '${target}'
feature_cols = [col for col in feature_cols if col in df.columns]
if target_col not in df.columns:
    raise ValueError(f"Target column '{target_col}' not found in dataset. Found columns: {list(df.columns)}")
X = df[feature_cols].copy()
y = df[target_col].copy()
valid_target_mask = y.notnull()
X = X.loc[valid_target_mask]
y = y.loc[valid_target_mask]
if y.dtype == 'object' or str(y.dtype) == 'category':
    target_encoder = LabelEncoder()
    y = target_encoder.fit_transform(y.astype(str))
${featureProcessingCode}
y_pred = ${evalPrediction}
${evaluationCode}
${modelSaveCode}`;
  }
  async function downloadNotebook() {
    const pythonCode = await buildPythonCode();
    const notebookData = {
      cells: [
        {
          cell_type: "markdown",
          metadata: {},
          source: ["# Generated ML Model Training Notebook\n", "Automated pipeline configured via ML Gym."]
        },
        {
          cell_type: "code",
          execution_count: null,
          metadata: {},
          outputs: [],
          source: pythonCode.split("\n").map((line, idx, arr) => idx === arr.length - 1 ? line : line + "\n")
        }
      ],
      metadata: { language_info: { name: "python" } },
      nbformat: 4,
      nbformat_minor: 2
    };
    const jsonString = JSON.stringify(notebookData, null, 2);
    const blob = new Blob([jsonString], { type: "application/json;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);
    const downloadAnchor = document.createElement('a');
    downloadAnchor.href = blobUrl;
    downloadAnchor.setAttribute("download", "ml_gym_model.ipynb");
    downloadAnchor.style.display = "none";
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    setTimeout(() => {
      downloadAnchor.remove();
      URL.revokeObjectURL(blobUrl);
    }, 1000);
  }
  async function buildInferencePythonCode() {
    let rawFilename = getAppStorage("dataset_filename");
    let filename = parseJSONSafe(rawFilename);
    if (typeof filename !== 'string' || !filename.trim()) {
      filename = "dataset.csv";
    } else {
      filename = filename.trim().replace(/^["']|["']$/g, "");
    }
    const inferenceFilename = "new_data.csv";
    let rawHeaders = getAppStorage("dataset_headers") || await idb.get("dataset_headers");
    let parsedHeaders = parseJSONSafe(rawHeaders) || [];
    let features = parseJSONSafe(getAppStorage("selected_features")) || parseJSONSafe(await idb.get("selected_features"));
    if (!Array.isArray(features) || features.length === 0) {
      if (Array.isArray(parsedHeaders) && parsedHeaders.length > 0) {
        features = parsedHeaders;
      } else {
        features = ["feature_1", "feature_2"];
      }
    }
    const model = (getAppStorage("selected_model") || "random forest").toLowerCase();
    const isTensorFlow = model.includes("tensorflow") || model.includes("keras") || model.includes("neural");
    const loadModelCode = isTensorFlow ? 
`import tensorflow as tf
import joblib
import numpy as np
print("Loading preprocessor and TensorFlow model...")
preprocessor = joblib.load('ml_gym_preprocessor.pkl')
model = tf.keras.models.load_model('ml_gym_model.keras')
print("Model and preprocessor loaded successfully!")
X_new_processed = preprocessor.transform(X_new)
predictions = model.predict(X_new_processed)
if len(predictions.shape) > 1 and predictions.shape[1] == 1:
    final_predictions = (predictions > 0.5).astype(int).ravel()
else:
    final_predictions = predictions.ravel()
` :
`import joblib
print("Loading ML pipeline...")
pipeline = joblib.load('ml_gym_model.pkl')
print("Pipeline loaded successfully!")
final_predictions = pipeline.predict(X_new)
`;
    return `import pandas as pd
import numpy as np
import os
import glob
inference_filename = '${inferenceFilename}'
df_new = None
if os.path.exists(inference_filename):
    df_new = pd.read_csv(inference_filename)
if df_new is None:
    kaggle_matches = glob.glob(f'/kaggle/input/**/{inference_filename}', recursive=True)
    if kaggle_matches:
        inference_filename = kaggle_matches[0]
        df_new = pd.read_csv(inference_filename)
if df_new is None:
    try:
        from google.colab import files
        print(f"File '{inference_filename}' not found. Please upload your inference dataset:")
        uploaded = files.upload()
        if uploaded:
            uploaded_name = list(uploaded.keys())[0]
            df_new = pd.read_csv(uploaded_name)
    except ImportError:
        pass
if df_new is None:
    raise FileNotFoundError(f"Could not locate '{inference_filename}'. Please upload or place the file in your workspace.")
print(f"Successfully loaded {df_new.shape[0]} rows and {df_new.shape[1]} columns.")
expected_features = ${JSON.stringify(features)}
feature_cols = [col for col in expected_features if col in df_new.columns]
if len(feature_cols) == 0:
    raise ValueError(f"None of the expected feature columns {expected_features} were found in the new dataset. Found columns: {list(df_new.columns)}")
X_new = df_new[feature_cols].copy()
for col in expected_features:
    if col not in X_new.columns:
        X_new[col] = np.nan
X_new = X_new[expected_features]
${loadModelCode}
df_results = df_new.copy()
df_results['predicted_target'] = final_predictions
print("\\n--- Prediction Results (First 10 Rows) ---")
display(df_results.head(10))
`;
  }
  async function downloadInferenceNotebook() {
    const pythonCode = await buildInferencePythonCode();
    const notebookData = {
      cells: [
        {
          cell_type: "markdown",
          metadata: {},
          source: [
            "# Generated ML Model Inference Notebook\n",
            "Automated inference pipeline configured via ML Gym.\n",
            "**Prerequisites:** Ensure `ml_gym_model.pkl` (or `ml_gym_preprocessor.pkl` + `ml_gym_model.keras`) and your new inference dataset (e.g., `new_data.csv`) are uploaded to the same directory."
          ]
        },
        {
          cell_type: "code",
          execution_count: null,
          metadata: {},
          outputs: [],
          source: pythonCode.split("\n").map((line, idx, arr) => idx === arr.length - 1 ? line : line + "\n")
        }
      ],
      metadata: { language_info: { name: "python" } },
      nbformat: 4,
      nbformat_minor: 2
    }; 
    const jsonString = JSON.stringify(notebookData, null, 2);
    const blob = new Blob([jsonString], { type: "application/json;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);
    const downloadAnchor = document.createElement('a');
    downloadAnchor.href = blobUrl;
    downloadAnchor.setAttribute("download", "ml_gym_inference.ipynb");
    downloadAnchor.style.display = "none";
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    setTimeout(() => {
      downloadAnchor.remove();
      URL.revokeObjectURL(blobUrl);
    }, 1000);
  }
  const btnDownload = document.getElementById("btn-download");
  const btnColab = document.getElementById("btn-colab");
  const btnKaggle = document.getElementById("btn-kaggle");
  const btnDownloadInference = document.getElementById("btn-download-inference");
  const btnColabInference = document.getElementById("btn-colab-inference");
  const btnKaggleInference = document.getElementById("btn-kaggle-inference");
  if (btnDownload) {
    btnDownload.addEventListener("click", async (e) => {
      e.preventDefault();
      const origText = btnDownload.innerText;
      btnDownload.innerText = "Generating...";
      await downloadNotebook();
      btnDownload.innerText = "Downloaded!";
      setTimeout(() => { btnDownload.innerText = origText; }, 2000);
    });
  }
  if (btnColab) {
    btnColab.addEventListener("click", async (e) => {
      e.preventDefault();
      const colabWin = window.open("about:blank", "_blank");
      await downloadNotebook();
      if (colabWin) { colabWin.location.href = "https://colab.research.google.com/#upload=true"; }
    });
  }
  if (btnKaggle) {
    btnKaggle.addEventListener("click", async (e) => {
      e.preventDefault();
      const kaggleWin = window.open("about:blank", "_blank");
      await downloadNotebook();
      if (kaggleWin) { kaggleWin.location.href = "https://www.kaggle.com/code"; }
    });
  }
  if (btnDownloadInference) {
    btnDownloadInference.addEventListener("click", async (e) => {
      e.preventDefault();
      const origText = btnDownloadInference.innerText;
      btnDownloadInference.innerText = "Generating...";
      await downloadInferenceNotebook();
      btnDownloadInference.innerText = "Downloaded!";
      setTimeout(() => { btnDownloadInference.innerText = origText; }, 2000);
    });
  }
  if (btnColabInference) {
    btnColabInference.addEventListener("click", async (e) => {
      e.preventDefault();
      const colabWin = window.open("about:blank", "_blank");
      await downloadInferenceNotebook();
      if (colabWin) { colabWin.location.href = "https://colab.research.google.com/#upload=true"; }
    });
  }
  if (btnKaggleInference) {
    btnKaggleInference.addEventListener("click", async (e) => {
      e.preventDefault();
      const kaggleWin = window.open("about:blank", "_blank");
      await downloadInferenceNotebook();
      if (kaggleWin) { kaggleWin.location.href = "https://www.kaggle.com/code"; }
    });
  }
  initAppState().then(() => {
    renderColumns();
  });
});