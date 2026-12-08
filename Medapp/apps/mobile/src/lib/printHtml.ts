import { Platform } from "react-native";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";

/**
 * Prints an HTML page. On the web it goes through a hidden frame, so only the page is
 * printed (the browser's dialog also offers "Save as PDF"); on a phone it opens the
 * system print dialog.
 */
export async function printHtml(html: string) {
  if (Platform.OS !== "web") {
    await Print.printAsync({ html });
    return;
  }
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  Object.assign(frame.style, { position: "fixed", right: "0", bottom: "0", width: "0", height: "0", border: "0" });
  document.body.appendChild(frame);
  const doc = frame.contentWindow!.document;
  doc.open();
  doc.write(html);
  doc.close();
  await new Promise((r) => setTimeout(r, 250)); // let the frame lay out before printing
  frame.contentWindow!.focus();
  frame.contentWindow!.print();
  setTimeout(() => frame.remove(), 60_000);
}

/** Phones only: makes a PDF of the page and opens the share sheet (WhatsApp, email, Files). */
export async function sharePdf(html: string, title: string) {
  const { uri } = await Print.printToFileAsync({ html });
  await Sharing.shareAsync(uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: title });
}
