import { LegalPage } from "../components/LegalPage";

export default function DeleteAccount() {
  return (
    <LegalPage
      title="Delete your account"
      updated="8 December 2026"
      intro="You can delete your FamilyHealth account yourself, in the app, at any time. Nothing needs to be emailed or approved."
      sections={[
        {
          title: "How to delete",
          body: ["Open FamilyHealth and sign in.", "Go to Settings, then Delete my account, and confirm.", "If you can no longer sign in, reset your password first from the sign-in page, then follow the same steps."],
        },
        {
          title: "What is removed",
          body: [
            "Your login, sign-in sessions and reminder device tokens, straight away.",
            "If nobody else is in your family, its records go with it: people, medicines, doses, readings, appointments, vaccines, and uploaded lab reports and their files.",
          ],
        },
        {
          title: "What stays",
          body: ["If other people remain in the family, its records stay for them. If you were the only admin, the longest-standing other member becomes admin. Your name is removed from the doses, readings and appointments you added, which then show no name."],
        },
        {
          title: "Keep a copy first",
          body: ["Settings, then Export everything, saves all your data as one file. Deletion cannot be undone."],
        },
      ]}
    />
  );
}
