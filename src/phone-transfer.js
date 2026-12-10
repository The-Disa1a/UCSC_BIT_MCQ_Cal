import { Peer } from "peerjs";
import QRCode from "qrcode";

const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const CHUNK_BYTES = 24 * 1024;
const SESSION_DURATION_MS = 10 * 60 * 1000;
const ALLOWED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

function createSessionToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
}

function safeFileName(name) {
  return name.replace(/[\\/\0]/g, "_").slice(0, 120) || "phone-image.jpg";
}

export function startPhoneImageReceiver({ canvas, status, onImage }) {
  let peer;
  let connection = null;
  let closed = false;
  let authenticated = false;
  let transfer = null;
  const token = createSessionToken();
  const mobileUrl = new URL(`${import.meta.env.BASE_URL}mobile.html`, window.location.origin);
  mobileUrl.searchParams.set("peer", "pending");
  mobileUrl.searchParams.set("token", token);
  let expireTimer;

  const setStatus = message => {
    status.textContent = message;
  };
  const stop = message => {
    if (closed) return;
    closed = true;
    clearTimeout(expireTimer);
    if (connection) connection.close();
    if (peer && !peer.destroyed) peer.destroy();
    if (message) setStatus(message);
  };

  if (!window.isSecureContext) {
    setStatus("Phone transfer needs a secure HTTPS page. Open the published site to scan a QR code.");
    return () => {};
  }

  setStatus("Connecting to the free PeerJS signaling service...");
  try {
    peer = new Peer();
  } catch (error) {
    setStatus(`Phone transfer could not start: ${error.message}`);
    return () => {};
  }

  peer.on("open", async peerId => {
    if (closed) return;
    mobileUrl.searchParams.set("peer", peerId);
    try {
      await QRCode.toCanvas(canvas, mobileUrl.toString(), {
        width: 220,
        margin: 1,
        errorCorrectionLevel: "M"
      });
      const localHost = ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname);
      setStatus(localHost
        ? "Local preview: this QR uses localhost and will not open on your phone. Use the published HTTPS site to transfer from mobile."
        : "Scan with your phone. The session expires in 10 minutes.");
      expireTimer = setTimeout(() => stop("Phone transfer session expired. Close and reopen this panel to start a new one."), SESSION_DURATION_MS);
    } catch (error) {
      setStatus(`The QR code could not be generated: ${error.message}`);
      stop();
    }
  });

  peer.on("connection", incoming => {
    if (closed || connection) {
      incoming.close();
      return;
    }
    connection = incoming;
    connection.on("data", data => {
      if (closed || !data || typeof data !== "object") return;
      if (!authenticated) {
        if (data.type !== "hello" || data.token !== token) {
          connection.close();
          connection = null;
          return;
        }
        authenticated = true;
        connection.send({ type: "ready" });
        setStatus("Phone connected. Choose or capture images on your phone.");
        return;
      }

      if (data.type === "file-start") {
        if (transfer || !ALLOWED_IMAGE_TYPES.has(data.mime)
          || !Number.isInteger(data.size) || data.size < 1 || data.size > MAX_IMAGE_BYTES) {
          connection.send({ type: "rejected", reason: "Image must be PNG, JPEG, or WebP and no larger than 15 MB." });
          return;
        }
        transfer = {
          name: safeFileName(String(data.name || "")),
          mime: data.mime,
          size: data.size,
          chunks: [],
          receivedBytes: 0
        };
        return;
      }

      if (data.type === "file-chunk" && transfer) {
        if (typeof data.value !== "string" || data.value.length > 33000) {
          transfer = null;
          connection.send({ type: "rejected", reason: "Invalid image data." });
          return;
        }
        let binary;
        try {
          binary = atob(data.value);
        } catch {
          transfer = null;
          connection.send({ type: "rejected", reason: "Invalid image data." });
          return;
        }
        const chunk = new Uint8Array(binary.length);
        for (let index = 0; index < binary.length; index++) chunk[index] = binary.charCodeAt(index);
        transfer.receivedBytes += chunk.length;
        if (transfer.receivedBytes > transfer.size) {
          transfer = null;
          connection.send({ type: "rejected", reason: "Image data exceeded its declared size." });
          return;
        }
        transfer.chunks.push(chunk);
        return;
      }

      if (data.type === "file-end" && transfer) {
        const currentTransfer = transfer;
        transfer = null;
        if (currentTransfer.receivedBytes !== currentTransfer.size) {
          connection.send({ type: "rejected", reason: "The image transfer was incomplete. Please try again." });
          return;
        }
        const file = new File(currentTransfer.chunks, currentTransfer.name, { type: currentTransfer.mime });
        try {
          onImage(file);
          connection.send({ type: "received", name: currentTransfer.name });
          setStatus(`Received ${currentTransfer.name}. You can send another image or add it to the paper.`);
        } catch (error) {
          connection.send({ type: "rejected", reason: `The image could not be added: ${error.message}` });
          setStatus(`The image could not be added: ${error.message}`);
        }
      }
    });
    connection.on("close", () => {
      connection = null;
      authenticated = false;
      transfer = null;
      if (!closed) setStatus("Phone disconnected. Scan the QR code again to reconnect.");
    });
    connection.on("error", error => {
      if (!closed) setStatus(`Phone connection failed: ${error.message}`);
    });
  });

  peer.on("error", error => {
    if (!closed) setStatus(`Phone transfer unavailable: ${error.message}. Check your internet connection and try again.`);
  });

  return () => stop();
}

export function connectPhoneToDesktop(peerId, token, onStatus) {
  let peer;
  let connection = null;
  let closed = false;
  let resolveReceipt = null;
  const setStatus = message => onStatus(message);

  try {
    peer = new Peer();
  } catch (error) {
    setStatus(`Could not connect: ${error.message}`);
    return { close() {} };
  }

  peer.on("open", () => {
    if (closed) return;
    connection = peer.connect(peerId, { reliable: true });
    connection.on("open", () => {
      connection.send({ type: "hello", token });
      setStatus("Connecting to the computer...");
    });
    connection.on("data", data => {
      if (data && data.type === "ready") {
        setStatus("Connected. Choose or take a photo, then send it.");
      } else if (data && data.type === "received") {
        setStatus(`Received on computer: ${data.name}`);
        if (resolveReceipt) {
          resolveReceipt();
          resolveReceipt = null;
        }
      } else if (data && data.type === "rejected") {
        setStatus(data.reason);
        if (resolveReceipt) {
          resolveReceipt(new Error(data.reason));
          resolveReceipt = null;
        }
      }
    });
    connection.on("close", () => {
      connection = null;
      if (!closed) setStatus("Connection closed. Scan a new QR code from the computer.");
    });
    connection.on("error", error => setStatus(`Connection failed: ${error.message}`));
  });
  peer.on("error", error => setStatus(`Could not connect: ${error.message}. Check both devices are online.`));

  async function sendFiles(files) {
    if (!connection || !connection.open) throw new Error("Connect to the computer before sending images.");
    for (const file of files) {
      const image = await compressImage(file);
      if (image.size > MAX_IMAGE_BYTES) throw new Error(`${file.name} is too large to send (15 MB maximum).`);
      connection.send({
        type: "file-start",
        name: image.name,
        mime: image.type,
        size: image.size
      });
      const bytes = new Uint8Array(await image.arrayBuffer());
      for (let offset = 0; offset < bytes.length; offset += CHUNK_BYTES) {
        const chunk = bytes.subarray(offset, Math.min(offset + CHUNK_BYTES, bytes.length));
        let binary = "";
        for (let index = 0; index < chunk.length; index++) binary += String.fromCharCode(chunk[index]);
        connection.send({ type: "file-chunk", value: btoa(binary) });
        await new Promise(resolve => setTimeout(resolve, 3));
      }
      const receipt = new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          resolveReceipt = null;
          reject(new Error("The computer did not confirm the image. Please try again."));
        }, 30000);
        resolveReceipt = error => {
          clearTimeout(timeout);
          if (error) reject(error);
          else resolve();
        };
      });
      connection.send({ type: "file-end" });
      await receipt;
    }
  }

  return {
    sendFiles,
    close() {
      closed = true;
      if (connection) connection.close();
      if (peer && !peer.destroyed) peer.destroy();
    }
  };
}

async function compressImage(file) {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error(`${file.name} is not a PNG, JPEG, or WebP image.`);
  }
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image compression is not supported in this browser.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(result => result ? resolve(result) : reject(new Error("The selected image could not be compressed.")), "image/jpeg", 0.82);
    });
    return new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" });
  } finally {
    bitmap.close();
  }
}
