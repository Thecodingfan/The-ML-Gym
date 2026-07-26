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