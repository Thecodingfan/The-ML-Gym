document.addEventListener("DOMContentLoaded", () => {
  const toggleSwitch = document.getElementById("dark-toggle");
  const text = document.getElementById("switch-label");
  if (toggleSwitch && text) {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (isDark) {
      toggleSwitch.checked = true;
      text.textContent = "Light Mode";
    } else {
      toggleSwitch.checked = false;
      text.textContent = "Dark Mode";
    }
    toggleSwitch.addEventListener('change', function() {
      if (this.checked) {
        document.documentElement.setAttribute('data-theme', 'dark');
        text.textContent = "Light Mode";
        localStorage.setItem('theme', 'dark');
      } else {
        document.documentElement.removeAttribute('data-theme');
        text.textContent = "Dark Mode";
        localStorage.setItem('theme', 'light');
      }
    });
  }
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
  const modParamsForm = document.getElementById("modparams");
  if (modParamsForm) {
    modParamsForm.addEventListener("submit", function (event) {
      event.preventDefault();
      const modelInput = document.getElementById('model-input');
      const taskInput = document.getElementById('task-input');
      const selectedModel = modelInput ? modelInput.value : '';
      const selectedTask = taskInput ? taskInput.value : '';
      localStorage.setItem("selected_model", selectedModel);
      if (selectedTask) {
        localStorage.setItem("selected_task", selectedTask);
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
  const uploadForm = document.getElementById("uploadform");
  const fileInput = document.getElementById("myfile");
  if (uploadForm) {
    uploadForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!fileInput || fileInput.files.length === 0) {
        alert("Please select a file first!");
        return;
      }
      const file = fileInput.files[0];
      const reader = new FileReader();
      reader.onload = function (e) {
        const fileContent = e.target.result;
        if (!fileContent || fileContent.trim() === "") {
          alert("Selected file is empty!");
          return;
        }
        const lines = fileContent.trim().split("\n");
        if (lines.length > 0 && lines[0].length > 0) {
          const headers = lines[0].split(",").map(header => header.trim());
          try {
            localStorage.setItem("dataset_headers", JSON.stringify(headers));
            localStorage.setItem("dataset_filename", file.name);

            const successMsg = document.getElementById("success-message");
            if (successMsg) {
              successMsg.innerHTML = 'Successfully implemented!, proceed to <a href="select.html">column selection</a>';
            }
          } catch (err) {
            console.error("Storage Error:", err);
            alert("File headers could not be saved to storage.");
          }
        } else {
          alert("Could not parse columns from CSV file.");
        }
      };
      reader.readAsText(file);
    });
  }
  const columnForm = document.getElementById("columnform");
  const targetSelect = document.getElementById("target-select");
  const featuresContainer = document.getElementById("features-container");
  if (columnForm && targetSelect && featuresContainer) {
    const rawHeaders = localStorage.getItem("dataset_headers");
    if (!rawHeaders) {
      featuresContainer.innerHTML = '<p>No dataset found. Please <a href="upload.html">upload a CSV file first</a>.</p>';
      return;
    }
    const headers = JSON.parse(rawHeaders);
    targetSelect.innerHTML = '<option value="">-- Select Target --</option>';
    featuresContainer.innerHTML = '';
    headers.forEach((header, index) => {
      const option = document.createElement("option");
      option.value = header;
      option.textContent = header;
      targetSelect.appendChild(option);
      const div = document.createElement("div");
      div.className = "checkbox-item";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.name = "features";
      checkbox.value = header;
      checkbox.id = `feature-${index}`;
      const label = document.createElement("label");
      label.htmlFor = `feature-${index}`;
      label.textContent = header;
      div.appendChild(checkbox);
      div.appendChild(label);
      featuresContainer.appendChild(div);
    });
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
      localStorage.setItem("selected_target", selectedTarget);
      localStorage.setItem("selected_features", JSON.stringify(selectedFeatures));
      const successMsg = document.getElementById("success-message");
      if (successMsg) {
        successMsg.innerHTML = 'Selection saved! Proceed to <a href="modparams.html">model configuration.</a>';
      }
    });
  }
});