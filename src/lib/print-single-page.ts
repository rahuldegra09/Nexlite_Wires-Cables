export function printSinglePage(elementId: string, pageHeightMm: number) {
  const page = document.getElementById(elementId);
  if (!(page instanceof HTMLElement)) {
    throw new Error(`Printable document #${elementId} was not found.`);
  }

  const originalZoom = page.style.getPropertyValue("zoom");
  const originalWidth = page.style.getPropertyValue("width");
  const originalWidthPriority = page.style.getPropertyPriority("width");
  const printMedia = window.matchMedia("print");
  let fitApplied = false;

  const restore = () => {
    window.removeEventListener("beforeprint", fitToPage);
    printMedia.removeEventListener("change", fitWhenPrintMediaChanges);
    if (originalZoom) {
      page.style.setProperty("zoom", originalZoom);
    } else {
      page.style.removeProperty("zoom");
    }
    if (originalWidth) {
      page.style.setProperty("width", originalWidth, originalWidthPriority);
    } else {
      page.style.removeProperty("width");
    }
    window.removeEventListener("afterprint", restore);
  };

  const fitToPage = () => {
    if (!printMedia.matches || fitApplied) return;
    fitApplied = true;
    const printableHeight = (pageHeightMm * 96) / 25.4;
    const contentHeight = Math.max(
      page.scrollHeight,
      page.getBoundingClientRect().height,
    );
    const scale = Math.min(1, printableHeight / contentHeight);
    if (scale < 1) {
      page.style.setProperty("zoom", String(scale));
      page.style.setProperty("width", `${100 / scale}%`, "important");
    }
  };

  const fitWhenPrintMediaChanges = (event: MediaQueryListEvent) => {
    if (event.matches) fitToPage();
  };

  window.addEventListener("beforeprint", fitToPage, { once: true });
  window.addEventListener("afterprint", restore, { once: true });
  printMedia.addEventListener("change", fitWhenPrintMediaChanges);

  try {
    window.print();
  } catch (error) {
    restore();
    window.removeEventListener("beforeprint", fitToPage);
    throw error;
  }
}
