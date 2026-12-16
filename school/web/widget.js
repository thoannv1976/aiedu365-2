/*
 * Nút chat nổi AIEDU365 – gắn vào bất kỳ trang nào (vd. aiedu365.com):
 *   <script src="https://aiedu365.web.app/widget.js" defer></script>
 * Tùy chọn: data-label="Hỏi đáp"  data-color="#1F3864"  data-mode="popup|newtab"  data-bot="tuyensinh" (bản Advanced)
 */
(function () {
  var s = document.currentScript;
  var base = s.src.replace(/widget\.js.*$/, "");
  var label = s.getAttribute("data-label") || "Hỏi đáp";
  var color = s.getAttribute("data-color") || "#1F3864";
  var mode = s.getAttribute("data-mode") || "popup";
  var bot = (s.getAttribute("data-bot") || "").replace(/[^a-z0-9-]/gi, "");
  var page = base + (bot ? "?bot=" + bot : "");
  var small = window.matchMedia("(max-width: 640px)").matches;

  var btn = document.createElement("button");
  btn.type = "button";
  btn.setAttribute("aria-label", label);
  btn.innerHTML = '<span style="font-size:20px;line-height:1">💬</span><span>' + label + "</span>";
  btn.style.cssText = "position:fixed;right:20px;bottom:20px;z-index:2147483000;display:flex;align-items:center;gap:8px;padding:12px 18px;border:0;border-radius:999px;background:" + color + ";color:#fff;font:600 15px/1.2 system-ui,Segoe UI,Arial,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25);cursor:pointer";

  var frame, wrap;
  function open() {
    if (mode === "newtab" || small) { window.open(page, "_blank", "noopener"); return; }
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.style.cssText = "position:fixed;right:20px;bottom:84px;z-index:2147483000;width:min(980px,calc(100vw - 40px));height:min(760px,calc(100vh - 110px));border-radius:16px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.3);background:#fff";
      frame = document.createElement("iframe");
      frame.src = base + "?embed=1" + (bot ? "&bot=" + bot : "");
      frame.title = "Trợ lý hỏi đáp";
      frame.allow = "clipboard-write";
      frame.style.cssText = "width:100%;height:100%;border:0";
      var close = document.createElement("button");
      close.type = "button";
      close.setAttribute("aria-label", "Đóng");
      close.textContent = "×";
      close.style.cssText = "position:absolute;top:10px;right:12px;width:32px;height:32px;border-radius:50%;border:0;background:rgba(0,0,0,.06);font-size:22px;cursor:pointer";
      close.onclick = function () { wrap.style.display = "none"; };
      var full = document.createElement("a");
      full.href = page; full.target = "_blank"; full.rel = "noopener"; full.textContent = "⤢";
      full.title = "Mở toàn màn hình";
      full.style.cssText = "position:absolute;top:10px;right:50px;width:32px;height:32px;border-radius:50%;background:rgba(0,0,0,.06);display:grid;place-items:center;text-decoration:none;color:#333;font-size:16px";
      wrap.appendChild(frame); wrap.appendChild(close); wrap.appendChild(full);
      document.body.appendChild(wrap);
    } else {
      wrap.style.display = wrap.style.display === "none" ? "block" : "none";
    }
  }
  btn.onclick = open;
  (document.body ? Promise.resolve() : new Promise(function (r) { document.addEventListener("DOMContentLoaded", r); })).then(function () { document.body.appendChild(btn); });
})();
