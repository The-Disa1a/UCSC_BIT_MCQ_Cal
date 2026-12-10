import { connectPhoneToDesktop } from "./phone-transfer.js";

const params = new URLSearchParams(window.location.search);
const peerId = params.get("peer");
const token = params.get("token");
const status = document.getElementById("phone-transfer-status");
const cameraInput = document.getElementById("phone-camera-input");
const imageInput = document.getElementById("phone-image-input");
const imageList = document.getElementById("phone-image-list");
const sendButton = document.getElementById("phone-send-images");
let selectedFiles = [];
let connection = null;

function renderFiles() {
  imageList.replaceChildren();
  for (const file of selectedFiles) {
    const item = document.createElement("li");
    item.className = "rounded-lg border bg-gray-50 px-3 py-2";
    item.textContent = `${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`;
    imageList.appendChild(item);
  }
  sendButton.disabled = selectedFiles.length === 0;
}

function addImages(files) {
  selectedFiles.push(...files.filter(file => file.type.startsWith("image/")));
  renderFiles();
}

cameraInput.addEventListener("change", () => {
  addImages(Array.from(cameraInput.files || []));
  cameraInput.value = "";
});
imageInput.addEventListener("change", () => {
  addImages(Array.from(imageInput.files || []));
  imageInput.value = "";
});

sendButton.addEventListener("click", async () => {
  if (!connection || !selectedFiles.length) return;
  const files = [...selectedFiles];
  sendButton.disabled = true;
  status.textContent = `Compressing and sending ${files.length} image${files.length === 1 ? "" : "s"}...`;
  try {
    await connection.sendFiles(files);
    selectedFiles = [];
    renderFiles();
    status.textContent = "All selected images were received by the computer.";
  } catch (error) {
    status.textContent = `Could not send images: ${error.message}`;
    sendButton.disabled = selectedFiles.length === 0;
  }
});

if (!peerId || !token || peerId === "pending") {
  status.textContent = "This QR link is incomplete or expired. Close this page and scan a new code from the computer.";
  cameraInput.disabled = true;
  imageInput.disabled = true;
} else if (!window.isSecureContext) {
  status.textContent = "Phone transfer requires the published HTTPS site. Open the secure site and scan its QR code again.";
  cameraInput.disabled = true;
  imageInput.disabled = true;
} else {
  connection = connectPhoneToDesktop(peerId, token, message => {
    status.textContent = message;
  });
}

window.addEventListener("pagehide", () => {
  if (connection) connection.close();
});
