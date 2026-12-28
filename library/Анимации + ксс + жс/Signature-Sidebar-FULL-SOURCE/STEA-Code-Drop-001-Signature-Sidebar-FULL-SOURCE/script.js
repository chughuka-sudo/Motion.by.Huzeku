const sidebar = document.getElementById("sidebar");
const toggle = document.getElementById("toggle");
const statePill = document.getElementById("statePill");
const searchInput = document.getElementById("searchInput");
const navButtons = [...document.querySelectorAll(".nav-btn")];

function setCollapsed(collapsed) {
  sidebar.classList.toggle("collapsed", collapsed);
  sidebar.classList.toggle("expanded", !collapsed);

  toggle.textContent = collapsed ? "›" : "‹";
  toggle.setAttribute("aria-expanded", String(!collapsed));
  toggle.setAttribute(
    "aria-label",
    collapsed ? "Expand sidebar" : "Collapse sidebar"
  );

  statePill.textContent = collapsed
    ? "Collapsed · 82px"
    : "Expanded · 276px";
}

toggle.addEventListener("click", () => {
  setCollapsed(!sidebar.classList.contains("collapsed"));
});

navButtons.forEach((button) => {
  button.addEventListener("click", () => {
    navButtons.forEach((item) => {
      item.classList.remove("active");
      item.querySelector(".active-rail")?.remove();
    });

    button.classList.add("active");

    const activeRail = document.createElement("span");
    activeRail.className = "active-rail";
    button.prepend(activeRail);
  });
});

document.addEventListener("keydown", (event) => {
  const shortcut =
    (event.metaKey || event.ctrlKey) &&
    event.key.toLowerCase() === "k";

  if (!shortcut) return;

  event.preventDefault();

  if (sidebar.classList.contains("collapsed")) {
    setCollapsed(false);
  }

  setTimeout(() => searchInput.focus(), 400);
});
