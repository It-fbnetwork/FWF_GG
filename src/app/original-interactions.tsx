"use client";

import { useEffect } from "react";
import { stores, storeBranch, storeCity } from "../site";
import type { BranchDirectory } from "../booking-branches";
import { trackingFields } from "../booking-tracking";
import type { LayoutSlug } from "./original-page";
import { startCarousel } from "./original-carousel";

const formNames = {
  city: "tinh_thanh",
  branch: "menu-940",
  name: "text-335",
  phone: "tel-278",
  combo: "menu-941",
};

function selectField(form: HTMLFormElement, name: string) {
  return form.elements.namedItem(name) as HTMLSelectElement | null;
}

function setBranches(form: HTMLFormElement, directory: BranchDirectory, city: string, branch = "") {
  const field = selectField(form, formNames.branch);
  if (!field) return;
  const options = Object.hasOwn(directory, city) ? directory[city] : [];
  field.replaceChildren(
    new Option(city ? "-- Chọn cơ sở --" : "Chọn tỉnh thành trước", ""),
    ...options.map((item) => new Option(item, item)),
  );
  field.value = options.includes(branch) ? branch : "";
  field.disabled = !options.length;
}

function startCountdowns(root: HTMLElement) {
  const timers = Array.from(root.querySelectorAll<HTMLElement>("[data-countdown]")).map((element) => {
    const units = (["day", "hour", "min", "sec"] as const).map((unit) => {
      const block = document.createElement("span");
      const number = document.createTextNode("");
      const label = document.createElement("strong");
      label.textContent = element.getAttribute(`data-text-${unit}`);
      block.append(number, label);
      return { block, number };
    });
    element.replaceChildren(...units.map(({ block }) => block));
    return { element, units, deadline: Date.parse((element.dataset.countdown ?? "").replaceAll("/", "-").replace(" ", "T") + ":00+07:00") };
  });

  function tick() {
    for (const { element, units, deadline } of timers) {
      const seconds = Math.max(0, Math.floor((deadline - Date.now()) / 1000)) || 0;
      const values = [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
      units.forEach(({ block, number }, index) => {
        number.data = String(values[index]);
        if (index === 0 && values[0] === 0) block.remove();
        else if (!block.isConnected) element.prepend(block);
      });
    }
  }
  tick();
  const interval = timers.length ? window.setInterval(tick, 1000) : undefined;
  return () => window.clearInterval(interval);
}

function bookingTracking() {
  const params = new URLSearchParams(window.location.search);
  const current = Object.fromEntries(trackingFields.flatMap((key) => {
    const value = params.get(key)?.trim();
    return value ? [[key, value.slice(0, 512)]] : [];
  }));
  try {
    const storageKey = "fwf-booking-attribution";
    if (Object.keys(current).length) sessionStorage.setItem(storageKey, JSON.stringify(current));
    else {
      const stored = JSON.parse(sessionStorage.getItem(storageKey) ?? "{}");
      return Object.fromEntries(trackingFields.flatMap((key) =>
        typeof stored?.[key] === "string" ? [[key, stored[key].slice(0, 512)]] : [],
      ));
    }
  } catch {
    return current;
  }
  return current;
}

export function OriginalInteractions({ slug }: { slug: LayoutSlug }) {
  useEffect(() => {
    const layout = document.getElementById("original-layout");
    if (!layout) return;
    const root: HTMLElement = layout;
    const tracking = bookingTracking();

    const cleanup = [startCountdowns(root)];
    const carouselObserver = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || !(target instanceof HTMLElement)) continue;
        carouselObserver.unobserve(target);
        cleanup.push(startCarousel(target));
      }
    });
    for (const carousel of root.querySelectorAll("[data-flickity-options]")) {
      carouselObserver.observe(carousel);
    }
    cleanup.push(() => carouselObserver.disconnect());
    const forms = Array.from(root.querySelectorAll<HTMLFormElement>("form[data-booking]"));
    const branchRequest = new AbortController();
    let directory: BranchDirectory = {};
    let directorySignature: string | undefined;
    let loadingBranches = false;

    async function refreshBranches() {
      if (!forms.length || loadingBranches || document.hidden) return;
      loadingBranches = true;
      try {
        const response = await fetch("/api/branches", { signal: branchRequest.signal, cache: "no-store" });
        if (!response.ok) throw new Error("Branch directory unavailable");
        const result = await response.json() as { ok: boolean; branches: BranchDirectory };
        if (!result.ok || !result.branches) throw new Error("Invalid branch directory");
        const signature = JSON.stringify(result.branches);
        if (directorySignature === signature) return;
        directorySignature = signature;
        directory = result.branches;
        const cities = Object.keys(directory);
        for (const form of forms) {
          const city = selectField(form, formNames.city);
          if (!city) continue;
          const previousCity = city.value || form.dataset.preferredCity || "";
          const previousBranch = selectField(form, formNames.branch)?.value || form.dataset.preferredBranch;
          city.replaceChildren(
            new Option(cities.length ? "Chọn tỉnh thành" : "Hiện chưa có cơ sở", ""),
            ...cities.map((value) => new Option(value, value)),
          );
          city.disabled = !cities.length;
          city.value = cities.includes(previousCity) ? previousCity : "";
          setBranches(form, directory, city.value, previousBranch);
        }
      } catch {
        if (!branchRequest.signal.aborted && !Object.keys(directory).length) {
          directorySignature = undefined;
          for (const form of forms) {
            selectField(form, formNames.city)?.replaceChildren(new Option("Chưa tải được tỉnh thành", ""));
          }
        }
      } finally {
        loadingBranches = false;
      }
    }

    for (const form of forms) {
      const city = selectField(form, formNames.city);
      if (city) {
        city.replaceChildren(new Option("Đang tải tỉnh thành…", ""));
        city.disabled = true;
      }
      setBranches(form, directory, "");
      const label = document.createElement("label");
      label.className = "original-booking-honeypot";
      label.setAttribute("aria-hidden", "true");
      label.textContent = "Website";
      const input = document.createElement("input");
      input.name = "website";
      input.autocomplete = "off";
      input.tabIndex = -1;
      label.append(input);
      form.append(label);
      cleanup.push(() => label.remove());
    }

    if (forms.length) {
      void refreshBranches();
      const timer = window.setInterval(refreshBranches, 60_000);
      document.addEventListener("visibilitychange", refreshBranches);
      cleanup.push(() => {
        branchRequest.abort();
        window.clearInterval(timer);
        document.removeEventListener("visibilitychange", refreshBranches);
      });
    }

    const menu = root.querySelector<HTMLElement>("#main-menu");
    const trigger = root.querySelector<HTMLElement>('[data-open="#main-menu"]');
    const floating = root.querySelector("#cta-form-btn");
    const sticky = root.querySelector<HTMLElement>("#header .header-wrapper");
    const header = sticky?.parentElement;
    let headerHeight = sticky?.offsetHeight ?? 0;
    const originalBodyOverflow = document.body.style.overflow;
    const menuHome = menu?.parentElement;
    const menuNext = menu?.nextSibling ?? null;
    const backdrop = document.createElement("div");
    const overlay = document.createElement("div");
    const panel = document.createElement("div");
    const closeButton = document.createElement("button");
    backdrop.className = "mfp-bg off-canvas off-canvas-left main-menu-overlay";
    overlay.className = "mfp-wrap off-canvas off-canvas-left";
    overlay.setAttribute("aria-label", "Menu chính");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.tabIndex = -1;
    panel.className = "mfp-content";
    closeButton.className = "mfp-close";
    closeButton.type = "button";
    closeButton.setAttribute("aria-label", "Đóng");
    closeButton.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
    overlay.append(panel, closeButton);

    let menuOpen = false;
    let menuFrame = 0;
    let menuDelay = 0;
    let activeModal: HTMLElement | null = null;
    let previousFocus: HTMLElement | null = null;

    function detachMenu() {
      if (menu && menuHome) {
        menu.classList.add("mfp-hide");
        menuHome.insertBefore(menu, menuNext);
      }
      overlay.remove();
      backdrop.remove();
      document.body.style.overflow = originalBodyOverflow;
    }

    function toggleMenu(open: boolean) {
      if (!menu || menuOpen === open) return;
      menuOpen = open;
      window.clearTimeout(menuDelay);
      window.cancelAnimationFrame(menuFrame);
      trigger?.setAttribute("aria-expanded", String(open));
      if (open) {
        menu.classList.remove("mfp-hide");
        panel.append(menu);
        root.append(backdrop, overlay);
        document.body.style.overflow = "hidden";
        backdrop.classList.remove("mfp-removing");
        overlay.classList.remove("mfp-removing");
        menuFrame = window.requestAnimationFrame(() => {
          menuFrame = window.requestAnimationFrame(() => {
            backdrop.classList.add("mfp-ready");
            overlay.classList.add("mfp-ready");
            overlay.focus({ preventScroll: true });
          });
        });
      } else {
        backdrop.classList.remove("mfp-ready");
        overlay.classList.remove("mfp-ready");
        backdrop.classList.add("mfp-removing");
        overlay.classList.add("mfp-removing");
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) detachMenu();
        else menuDelay = window.setTimeout(detachMenu, 300);
        trigger?.focus({ preventScroll: true });
      }
    }

    function closeModal() {
      if (activeModal) {
        activeModal.style.display = "";
        activeModal = null;
        previousFocus?.focus();
      }
    }

    function showBranch(modal: HTMLElement, opener: HTMLElement) {
      closeModal();
      activeModal = modal;
      previousFocus = opener;
      modal.style.display = "block";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      const form = modal.querySelector<HTMLFormElement>("form[data-booking]");
      const name = modal.querySelector("h3")?.textContent?.trim();
      const store = stores.find((item) => item.name === name);
      if (form && store) {
        const city = storeCity(store);
        const cityField = selectField(form, formNames.city);
        form.dataset.preferredCity = city;
        form.dataset.preferredBranch = storeBranch(store);
        if (cityField) cityField.value = Object.hasOwn(directory, city) ? city : "";
        setBranches(form, directory, cityField?.value ?? "", form.dataset.preferredBranch);
      }
      modal.querySelector<HTMLElement>("input:not([type=hidden])")?.focus();
    }

    function scrollToSection(target: HTMLElement) {
      const offset = sticky?.offsetHeight ?? 60;
      window.scrollTo({
        top: window.scrollY + target.getBoundingClientRect().top - offset,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
    }

    function onClick(event: MouseEvent) {
      if (!(event.target instanceof Element)) return;
      const clicked = event.target;
      const menuTrigger = clicked.closest('[data-open="#main-menu"]');
      if (menuTrigger || clicked === backdrop || clicked === closeButton || clicked === overlay) {
        event.preventDefault();
        toggleMenu(Boolean(menuTrigger) && !menuOpen);
        return;
      }
      const opener = clicked.closest<HTMLElement>("[data-open-branch]");
      if (opener) {
        const modal = document.getElementById(opener.dataset.openBranch ?? "");
        if (modal) showBranch(modal, opener);
        return;
      }
      if (clicked === activeModal || clicked.closest(".dsm-close")) {
        closeModal();
        return;
      }
      const anchor = clicked.closest<HTMLAnchorElement>('a[href^="#"]');
      if (!anchor) return;
      const hash = anchor.getAttribute("href")?.slice(1);
      if (!hash) return;
      const visible = Array.from(root.querySelectorAll<HTMLElement>("[id]"));
      const target = visible.find((element) => element.id === hash && element.getClientRects().length);
      const form = Array.from(root.querySelectorAll<HTMLElement>("form[data-booking]")).find((item) => item.getClientRects().length);
      const destination = target ?? form;
      if (destination) {
        event.preventDefault();
        scrollToSection(destination);
      } else if (anchor.classList.contains("js-scroll-trigger")) {
        event.preventDefault();
        window.location.assign("/#form_update_data");
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (activeModal) closeModal();
        else if (menuOpen) toggleMenu(false);
      }
      if (event.key === "Tab" && menuOpen) {
        const links = Array.from(panel.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"));
        const focusable = [...links, closeButton];
        const index = focusable.indexOf(document.activeElement as HTMLElement);
        if (index === -1 || (!event.shiftKey && index === focusable.length - 1) || (event.shiftKey && index === 0)) {
          event.preventDefault();
          (event.shiftKey ? focusable.at(-1) : focusable[0])?.focus();
        }
      }
      if ((event.key === "Enter" || event.key === " ") && event.target instanceof Element && event.target.matches(".dsm-close")) {
        event.preventDefault();
        closeModal();
      }
    }

    function onChange(event: Event) {
      const field = event.target;
      if (field instanceof HTMLSelectElement && field.name === formNames.city && field.form) {
        delete field.form.dataset.preferredCity;
        delete field.form.dataset.preferredBranch;
        setBranches(field.form, directory, field.value);
      }
    }

    async function onSubmit(event: SubmitEvent) {
      const form = event.target;
      if (!(form instanceof HTMLFormElement) || !form.hasAttribute("data-booking")) return;
      event.preventDefault();
      if (form.classList.contains("submitting")) return;

      const data = new FormData(form);
      const submit = form.querySelector<HTMLInputElement>("[type=submit]");
      const output = form.querySelector<HTMLElement>(".wpcf7-response-output");
      if (!data.get(formNames.city) || !data.get(formNames.branch)) {
        if (output) output.textContent = "Vui lòng chọn tỉnh thành và cơ sở. Nếu chưa thấy danh sách, hãy thử lại.";
        form.classList.add("invalid");
        void refreshBranches();
        return;
      }
      form.classList.remove("invalid", "failed", "sent");
      form.classList.add("submitting");
      if (submit) submit.disabled = true;
      try {
        const response = await fetch("/api/booking", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            source: slug,
            name: data.get(formNames.name),
            phone: data.get(formNames.phone),
            city: data.get(formNames.city),
            branch: data.get(formNames.branch),
            combo: data.get(formNames.combo),
            website: data.get("website"),
            ...tracking,
          }),
        });
        const dataResponse = await response.json();
        if (!response.ok || dataResponse.ok !== true) {
          form.classList.add(response.status === 400 ? "invalid" : "failed");
          if (output) output.textContent = dataResponse.message || "Gửi đăng ký chưa thành công. Vui lòng thử lại.";
          if (submit) submit.disabled = false;
          return;
        }
        form.classList.add("sent");
        if (output) output.textContent = "Xin cảm ơn, form đã được gửi thành công.";
        const timer = window.setTimeout(() => window.location.assign("/thankyou/"), 3000);
        cleanup.push(() => window.clearTimeout(timer));
      } catch {
        form.classList.add("failed");
        if (output) output.textContent = "Không thể gửi đăng ký lúc này. Vui lòng thử lại hoặc gọi 088 986 6666.";
        if (submit) submit.disabled = false;
      } finally {
        form.classList.remove("submitting");
      }
    }

    function onScroll() {
      const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
      floating?.classList.toggle("is-active", scrollHeight > 0 && window.scrollY / scrollHeight >= 0.3);
      if (header && sticky) {
        if (!sticky.classList.contains("stuck")) headerHeight = sticky.offsetHeight;
        const fixed = window.scrollY > headerHeight + 100;
        header.style.minHeight = fixed ? `${headerHeight}px` : "";
        sticky.classList.toggle("stuck", fixed);
      }
    }
    function onResize() {
      sticky?.classList.remove("stuck");
      onScroll();
    }
    onScroll();

    root.addEventListener("click", onClick);
    root.addEventListener("submit", onSubmit);
    root.addEventListener("change", onChange);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      cleanup.forEach((dispose) => dispose());
      window.clearTimeout(menuDelay);
      window.cancelAnimationFrame(menuFrame);
      detachMenu();
      root.removeEventListener("click", onClick);
      root.removeEventListener("submit", onSubmit);
      root.removeEventListener("change", onChange);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [slug]);
  return null;
}
