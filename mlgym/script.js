const toggleSwitch = document.getElementById("dark-toggle");
const text = document.getElementById("switch-label");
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
        document.documentElement.setAttribute('data-theme', 'light');
        text.textContent = "Dark Mode";
        localStorage.setItem('theme', 'light');
    }
});
document.addEventListener("DOMContentLoaded", () => {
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
        //console.log("Loaded file:", file.name); (Just some debugging statements that might come helpful)
        //console.log("Dataset preview:\n", fileContent.substring(0, 150)); (Just some debugging statements that might come helpful)
        idk=document.getElementById("success message");
        idk.innerHTML = 'Successfully implemented!, proceed to <a href="select.html">column selection</a>';
      };
      reader.readAsText(file);
    });
  }
});