document.addEventListener("DOMContentLoaded", () => {
  // Global in-memory app state
  const APP_STATE = {};

  // Initialize state from all available sources (URL params -> localStorage -> window.name)
  function initAppState() {
    // 1. Try window.name
    try {
      if (window.name) {
        const parsed = JSON.parse(window.name);
        if (parsed && typeof parsed === 'object') {
          Object.assign(APP_STATE, parsed);
        }
      }
    } catch (e) {}

    // 2. Try localStorage
    try {
      const keys = ['theme', 'dataset_headers', 'dataset_filename', 'selected_target', 'selected_features', 'selected_model', 'selected_task'];
      keys.forEach(k => {
        const val = localStorage.getItem(k);
        if (val !== null && val !== undefined) {
          APP_STATE[k] = val;
        }
      });
    } catch (e) {}

    // 3. High priority: URL Search Params override (if navigating from another page)
    try {
      const urlParams = new URLSearchParams(window.location.search);
      urlParams.forEach((val, key) => {
        if (val) {
          APP_STATE[key] = val;
        }
      });
    } catch (e) {}
  }

  initAppState();

  function getAppStorage(key) {
    if (APP_STATE[key] !== undefined && APP_STATE[key] !== null) {
      return typeof APP_STATE[key] === 'object' ? JSON.stringify(APP_STATE[key]) : String(APP_STATE[key]);
    }
    return null;
  }

  function setAppStorage(key, val) {
    APP_STATE[key] = val;

    // Persist to localStorage
    try {
      localStorage.setItem(key, val);
    } catch (e) {}

    // Persist to window.name
    try {
      let data = {};
      if (window.name) {
        try { data = JSON.parse(window.name); } catch(e) {}
      }
      try {
        data[key] = JSON.parse(val);
      } catch(e) {
        data[key] = val;
      }
      window.name = JSON.stringify(data);
    } catch (e) {}

    // Sync current URL search params without reload
    try {
      const url = new URL(window.location.href);
      url.searchParams.set(key, val);
      window.history.replaceState({}, '', url.toString());
    } catch(e) {}
  }

  function removeAppStorage(key) {
    delete APP_STATE[key];

    try {
      localStorage.removeItem(key);
    } catch (e) {}

    try {
      if (window.name) {
        let data = JSON.parse(window.name);
        delete data[key];
        window.name = JSON.stringify(data);
      }
    } catch (e) {}

    try {
      const url = new URL(window.location.href);
      url.searchParams.delete(key);
      window.history.replaceState({}, '', url.toString());
    } catch(e) {}
  }

  // --- Dark / Light Theme Switching ---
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

  const storedTheme = getAppStorage('theme');
  if (storedTheme === 'dark' || storedTheme === 'light') {
    applyTheme(storedTheme);
  } else {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    applyTheme(isDark ? 'dark' : 'light');
  }

  if (toggleSwitch) {
    toggleSwitch.addEventListener('change', function () {
      const newTheme = this.checked ? 'dark' : 'light';
      applyTheme(newTheme);
      setAppStorage('theme', newTheme);
    });
  }

  // --- Universal Link Click Handler ---
  // Guarantees all active state (theme, dataset, etc.) transfers to ANY page clicked
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a');
    if (link && link.getAttribute('href') && !link.getAttribute('href').startsWith('#') && !link.getAttribute('href').startsWith('http://') && !link.getAttribute('href').startsWith('https://')) {
      try {
        const url = new URL(link.href, window.location.href);

        const currentTheme = getAppStorage('theme') || (document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
        if (currentTheme) {
          url.searchParams.set('theme', currentTheme);
        }

        const currentHeaders = getAppStorage('dataset_headers');
        const currentFile = getAppStorage('dataset_filename');
        if (currentHeaders && !url.searchParams.has('dataset_headers')) {
          url.searchParams.set('dataset_headers', currentHeaders);
        }
        if (currentFile && !url.searchParams.has('dataset_filename')) {
          url.searchParams.set('dataset_filename', currentFile);
        }

        link.href = url.toString();
      } catch (err) {}
    }
  });

  // --- Custom Select Dropdowns ---
  const customSelects = document.querySelectorAll('.custom-select');
  if (customSelects.length > 0) {
    customSelects.forEach(selectWrapper => {
      const selectBox = selectWrapper.querySelector('.select-box');
      const selectedLabel = selectWrapper.querySelector('.selected-label') || selectWrapper.querySelector('#selected-label');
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
          if (selectWrapper.id === 'model-select' || selectWrapper.parentElement.id === 'modparams') {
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
            if (fallbackInput) fallbackInput.value = value;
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

  // --- Model Options Page (modparams.html) ---
  const modParamsForm = document.getElementById("modparams");
  if (modParamsForm) {
    const savedModel = getAppStorage("selected_model");
    const savedTask = getAppStorage("selected_task");

    if (savedModel) {
      const modelInput = document.getElementById('model-input');
      if (modelInput) modelInput.value = savedModel;
    }
    if (savedTask) {
      const taskInput = document.getElementById('task-input');
      if (taskInput) taskInput.value = savedTask;
    }

    modParamsForm.addEventListener("submit", function (event) {
      event.preventDefault();
      const modelInput = document.getElementById('model-input');
      const taskInput = document.getElementById('task-input');
      const selectedModel = modelInput ? modelInput.value : '';
      const selectedTask = taskInput ? taskInput.value : '';
      setAppStorage("selected_model", selectedModel);
      if (selectedTask) {
        setAppStorage("selected_task", selectedTask);
      }
      const successMsg = document.getElementById("success-message");
      if (successMsg) {
        if (selectedTask) {
          successMsg.innerHTML = `Model configuration saved: <strong>${selectedModel}</strong> (${selectedTask})`;
        } else {
          successMsg.innerHTML = `Model configuration saved: <strong>${selectedModel}</strong>`;
        }
      }
    });
  }

  // --- Upload Page (upload.html) ---
  const uploadForm = document.getElementById("uploadform");
  const fileInput = document.getElementById("myfile");
  const successMsg = document.getElementById("success-message");

  function processCSVFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (e) {
      let fileContent = e.target.result;
      if (!fileContent || fileContent.trim() === "") {
        if (successMsg) successMsg.innerHTML = '<span style="color: #ff4d4d;">Selected file is empty!</span>';
        return;
      }

      // Strip UTF-8 Byte Order Mark (BOM) if present
      if (fileContent.charCodeAt(0) === 0xFEFF) {
        fileContent = fileContent.slice(1);
      }

      const lines = fileContent.split(/\r?\n/).filter(line => line.trim().length > 0);
      if (lines.length > 0) {
        const firstLine = lines[0].trim();

        // Auto-detect delimiter: comma, semicolon, tab, pipe
        let delimiter = ",";
        if (firstLine.includes(";") && !firstLine.includes(",")) {
          delimiter = ";";
        } else if (firstLine.includes("\t") && !firstLine.includes(",")) {
          delimiter = "\t";
        } else if (firstLine.includes("|") && !firstLine.includes(",")) {
          delimiter = "|";
        }

        // Parse and clean header names
        const headers = firstLine
          .split(delimiter)
          .map(h => h.trim().replace(/^["']|["']$/g, "").trim())
          .filter(h => h.length > 0);

        if (headers.length > 0) {
          const headersJson = JSON.stringify(headers);
          setAppStorage("dataset_headers", headersJson);
          setAppStorage("dataset_filename", file.name);

          const currentTheme = getAppStorage('theme') || 'light';
          const selectHref = `select.html?dataset_headers=${encodeURIComponent(headersJson)}&dataset_filename=${encodeURIComponent(file.name)}&theme=${currentTheme}`;

          if (successMsg) {
            successMsg.style.color = "green";
            successMsg.innerHTML = `Successfully uploaded <strong>${file.name}</strong> (${headers.length} columns detected)!<br><br>` +
              `<a href="${selectHref}" style="display: inline-block; padding: 10px 18px; background-color: #2196F3; color: white; border-radius: 4px; text-decoration: none; font-weight: bold;">Proceed to Column Selection →</a>`;
          }
        } else {
          if (successMsg) successMsg.innerHTML = '<span style="color: #ff4d4d;">Could not parse columns from CSV file.</span>';
        }
      } else {
        if (successMsg) successMsg.innerHTML = '<span style="color: #ff4d4d;">Could not parse columns from CSV file.</span>';
      }
    };
    reader.readAsText(file);
  }

  function loadDemoData() {
    const demoHeaders = ["Age", "Income", "Education_Level", "Credit_Score", "Purchased"];
    const headersJson = JSON.stringify(demoHeaders);
    setAppStorage("dataset_headers", headersJson);
    setAppStorage("dataset_filename", "sample_housing_dataset.csv");
    return { headersJson, filename: "sample_housing_dataset.csv" };
  }

  if (uploadForm && fileInput) {
    function updateDatasetStatus() {
      const existingFile = getAppStorage("dataset_filename");
      const rawHeaders = getAppStorage("dataset_headers");
      const currentTheme = getAppStorage('theme') || 'light';
      if (existingFile && rawHeaders && successMsg) {
        try {
          const hList = JSON.parse(rawHeaders);
          const selectHref = `select.html?dataset_headers=${encodeURIComponent(rawHeaders)}&dataset_filename=${encodeURIComponent(existingFile)}&theme=${currentTheme}`;
          successMsg.style.color = "green";
          successMsg.innerHTML = `Active dataset: <strong>${existingFile}</strong> (${hList.length} columns detected).<br><br>` +
            `<a href="${selectHref}" style="display: inline-block; padding: 10px 18px; background-color: #2196F3; color: white; border-radius: 4px; text-decoration: none; font-weight: bold;">Proceed to Column Selection →</a> ` +
            `<span style="margin-left: 10px; font-size: 14px;">(<a href="#" id="clear-dataset-btn" style="color: #ff4d4d; text-decoration: underline;">Clear dataset</a>)</span>`;

          const clearBtn = document.getElementById("clear-dataset-btn");
          if (clearBtn) {
            clearBtn.addEventListener("click", function (e) {
              e.preventDefault();
              removeAppStorage("dataset_filename");
              removeAppStorage("dataset_headers");
              removeAppStorage("selected_target");
              removeAppStorage("selected_features");
              fileInput.value = "";
              successMsg.innerHTML = '<span style="color: #888;">Dataset cleared. Please choose a CSV file.</span>';
            });
          }
        } catch (e) {}
      }
    }

    updateDatasetStatus();

    const sampleBtn = document.getElementById("load-sample-btn");
    if (sampleBtn) {
      sampleBtn.addEventListener("click", function () {
        const demo = loadDemoData();
        const currentTheme = getAppStorage('theme') || 'light';
        const selectHref = `select.html?dataset_headers=${encodeURIComponent(demo.headersJson)}&dataset_filename=${encodeURIComponent(demo.filename)}&theme=${currentTheme}`;
        if (successMsg) {
          successMsg.style.color = "green";
          successMsg.innerHTML = `Loaded Sample Dataset: <strong>${demo.filename}</strong> (5 columns detected)!<br><br>` +
            `<a href="${selectHref}" style="display: inline-block; padding: 10px 18px; background-color: #2196F3; color: white; border-radius: 4px; text-decoration: none; font-weight: bold;">Proceed to Column Selection →</a>`;
        }
      });
    }

    fileInput.addEventListener("change", function () {
      if (fileInput.files && fileInput.files.length > 0) {
        processCSVFile(fileInput.files[0]);
      }
    });

    uploadForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!fileInput.files || fileInput.files.length === 0) {
        alert("Please select a CSV file first!");
        return;
      }
      processCSVFile(fileInput.files[0]);
    });
  }

  // --- Column Selection Page (select.html) ---
  const columnForm = document.getElementById("columnform");
  const targetSelect = document.getElementById("target-select");
  const featuresContainer = document.getElementById("features-container");

  function renderColumns() {
    if (!columnForm || !targetSelect || !featuresContainer) return;
    let rawHeaders = getAppStorage("dataset_headers");

    // Fallback: Auto load demo dataset if no dataset is found anywhere
    if (!rawHeaders) {
      const demo = loadDemoData();
      rawHeaders = demo.headersJson;
    }

    let headers = [];
    try {
      headers = JSON.parse(rawHeaders);
    } catch (e) {
      console.error("Error parsing stored dataset headers:", e);
    }

    if (!Array.isArray(headers) || headers.length === 0) {
      featuresContainer.innerHTML = '<p style="color: #ff4d4d;">No valid columns detected. Please <a href="upload.html">upload a valid CSV file</a>.</p>';
      return;
    }

    const savedTarget = getAppStorage("selected_target");
    let savedFeatures = [];
    try {
      savedFeatures = JSON.parse(getAppStorage("selected_features") || "[]");
    } catch (e) {}

    targetSelect.innerHTML = '<option value="">-- Select Target --</option>';
    featuresContainer.innerHTML = '';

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
    renderColumns();

    columnForm.addEventListener("submit", function (event) {
      event.preventDefault();
      const selectedTarget = targetSelect.value;
      const selectedFeatures = Array.from(
        document.querySelectorAll('input[name="features"]:checked')
      ).map(cb => cb.value);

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

      setAppStorage("selected_target", selectedTarget);
      const featuresJson = JSON.stringify(selectedFeatures);
      setAppStorage("selected_features", featuresJson);

      const currentTheme = getAppStorage('theme') || 'light';
      const modHref = `modparams.html?selected_target=${encodeURIComponent(selectedTarget)}&selected_features=${encodeURIComponent(featuresJson)}&theme=${currentTheme}`;

      const successMsg = document.getElementById("success-message");
      if (successMsg) {
        successMsg.style.color = "green";
        successMsg.innerHTML = `Selection saved!<br><br>` +
          `<a href="${modHref}" style="display: inline-block; padding: 10px 18px; background-color: #2196F3; color: white; border-radius: 4px; text-decoration: none; font-weight: bold;">Proceed to Model Options →</a>`;
      }
    });
  }
});