(() => {
  "use strict";

  const openedByParent = new Set();

  function selectLight(light) {
    const button = document.querySelector(`.light[data-light="${light}"]`);
    if (button) button.click();
  }

  function openTree() {
    if (openedByParent.has("open")) return;
    openedByParent.add("open");
    const openButton = document.querySelector("#openGift");
    if (openButton) openButton.click();
  }

  window.addEventListener("message", (event) => {
    const data = event.data || {};
    if (data.type === "linlin-open-tree") openTree();
    if (data.type === "linlin-light") selectLight(data.light);
  });

  const observer = new MutationObserver(() => {
    if (document.body.classList.contains("mode-tree")) {
      window.parent.postMessage({ type: "linlin-tree-stage" }, "*");
    }
  });
  observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });

  window.parent.postMessage({ type: "linlin-tree-loaded" }, "*");
  requestAnimationFrame(openTree);
})();
