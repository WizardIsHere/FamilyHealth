import { LegalPage } from "../components/LegalPage";

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy policy"
      updated="8 December 2026"
      intro="FamilyHealth helps a family keep track of medicines, doses, readings, appointments and lab reports. This page says what we keep, why, and how you can take it back."
      sections={[
        {
          title: "What we keep",
          body: [
            "Your account: your name, email and a password we store only as a hash.",
            "What you add about each person: name, date of birth, medicines and dose times, whether each dose was taken and by whom, blood pressure and sugar readings, appointments, vaccines, lab reports you upload, and the emergency details you choose to fill in (blood group, allergies, conditions, contacts).",
            "A device token, if you turn on reminders, so we can send them to your phone.",
          ],
        },
        {
          title: "Why we keep it",
          body: ["Only to run the app for your family: showing the calendar, sending reminders, and making the pages you ask for, such as the summary for the doctor. We do not sell it and we do not use it for advertising."],
        },
        {
          title: "Who can see it",
          body: [
            "People you invite to your family, with the role you give them. A caregiver can change things; a family member sees only their own page.",
            "Reminder notifications pass through Expo's push service. They carry no names and no medical details, only a general prompt to open the app.",
            "If you upload a lab report, the picture may be sent to Google's Gemini service to pull out the values. Nothing is sent unless you upload a report.",
          ],
        },
        {
          title: "Your emergency card",
          body: ["The QR code on the emergency card holds the card's text itself. It is not a link to our servers, so anyone who scans the code, or sees a screenshot of it, can read what is on the card. Share it only with people you trust."],
        },
        {
          title: "Your choices",
          body: [
            "Export: Settings, then Export everything, gives you all your data as one file.",
            "Delete: Settings, then Delete my account, removes your login. If nobody else is in your family, its records are deleted too. Details are on the account-deletion page.",
          ],
        },
        {
          title: "Storage and security",
          body: ["Data is held in a managed database and file store, sent over encrypted connections. Sign-in tokens expire and can be revoked by signing out. No system is perfectly secure, so please keep your password private and your phone locked."],
        },
        {
          title: "Not medical advice",
          body: ["The app shows what you enter and flags readings against common ranges. It does not diagnose and does not replace your doctor. In an emergency, call your local emergency number."],
        },
        {
          title: "Changes and contact",
          body: ["If this policy changes in a way that matters, the date above changes and the app will say so. Questions or requests about your data: write to the address on the app's store page."],
        },
      ]}
    />
  );
}
