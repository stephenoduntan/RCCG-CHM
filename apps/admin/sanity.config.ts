import { defineConfig, useClient } from "sanity";
import { structureTool } from "sanity/structure";
import { visionTool } from "@sanity/vision";
import { schemaTypes } from "./schemas";

const PUBLISHABLE_TYPES = [
  "sermon",
  "event",
  "leadership",
  "group",
  "announcement",
  "blog",
  "gallery",
  "houseFellowship",
];

async function triggerFrontendRevalidation(schemaType: string) {
  try {
    const siteUrl =
      process.env.SANITY_STUDIO_SITE_URL ||
      process.env.NEXT_PUBLIC_SITE_URL ||
      "https://rccgchm.com";
    await fetch(`${siteUrl.replace(/\/$/, "")}/api/revalidate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: schemaType }),
    }).catch(() => {});
  } catch {
    // Non-blocking best-effort revalidation trigger from Studio
  }
}

function createFeaturedEventPublishAction(originalPublishAction: any) {
  return function FeaturedEventPublishAction(props: any) {
    const originalResult = originalPublishAction(props);
    const client = useClient({ apiVersion: "2024-01-01" });

    return {
      ...originalResult,
      onHandle: async () => {
        const isFeatured = props.draft?.isFeatured ?? props.published?.isFeatured;
        if (isFeatured) {
          try {
            const docId = props.id.replace(/^drafts\./, "");
            const otherFeaturedIds: string[] = await client.fetch(
              `*[_type == "event" && isFeatured == true && !(_id in [$id, $draftId])]._id`,
              { id: docId, draftId: `drafts.${docId}` }
            );

            if (otherFeaturedIds.length > 0) {
              const tx = client.transaction();
              for (const id of otherFeaturedIds) {
                tx.patch(id, (patch) => patch.set({ isFeatured: false }));
              }
              await tx.commit();
            }
          } catch (err) {
            console.error("Error clearing previous featured event:", err);
          }
        }
        if (originalResult && typeof originalResult.onHandle === "function") {
          originalResult.onHandle();
        }
        await triggerFrontendRevalidation("event");
      },
    };
  };
}

function createToggleVisibilityAction(schemaType: string) {
  return function ToggleVisibilityAction(props: any) {
    const client = useClient({ apiVersion: "2024-01-01" });
    const doc = props.draft || props.published;

    if (!doc) return null;

    const currentlyPublished = doc.isPublished !== false;

    return {
      label: currentlyPublished ? "Unpublish (Hide on Site)" : "Republish to Website",
      tone: currentlyPublished ? ("caution" as const) : ("positive" as const),
      onHandle: async () => {
        const nextPublished = !currentlyPublished;
        const cleanId = props.id.replace(/^drafts\./, "");
        const tx = client.transaction();

        if (props.published) {
          tx.patch(cleanId, (p) => p.set({ isPublished: nextPublished }));
        }
        if (props.draft) {
          tx.patch(`drafts.${cleanId}`, (p) => p.set({ isPublished: nextPublished }));
        }

        try {
          await tx.commit();
          await triggerFrontendRevalidation(schemaType);
        } catch (err) {
          console.error("Failed to toggle publish state:", err);
        } finally {
          props.onComplete();
        }
      },
    };
  };
}

function VisibilityStatusBadge(props: any) {
  const doc = props.draft || props.published;
  if (!doc) return null;
  const isPublished = doc.isPublished !== false;
  return {
    label: isPublished ? "Published" : "Unpublished / Draft",
    title: isPublished
      ? "Visible on the public church website"
      : "Hidden from the public church website (Draft)",
    color: isPublished ? ("success" as const) : ("warning" as const),
  };
}

export default defineConfig({
  name: "default",
  title: "RCCG Court of His Majesty — Admin Management Portal",

  projectId: process.env.SANITY_STUDIO_PROJECT_ID || process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || "ct660z6u",
  dataset: process.env.SANITY_STUDIO_DATASET || process.env.NEXT_PUBLIC_SANITY_DATASET || "production",

  plugins: [
    structureTool({
      structure: (S) =>
        S.list()
          .title("Church Content Management")
          .items([
            S.listItem()
              .title("Watch Online & Livestream")
              .schemaType("watchOnline")
              .child(
                S.document()
                  .schemaType("watchOnline")
                  .documentId("watchOnlineSettings")
                  .title("Watch Online & Livestream Settings")
              ),

            S.divider(),

            S.listItem()
              .title("Sermons & Media")
              .schemaType("sermon")
              .child(S.documentTypeList("sermon").title("Sermons")),

            // ── Events & Conferences Categorized into All / Upcoming / Past ──
            S.listItem()
              .title("Events & Conferences")
              .schemaType("event")
              .child(
                S.list()
                  .title("Events & Conferences")
                  .items([
                    S.listItem()
                      .title("All Events")
                      .schemaType("event")
                      .child(
                        S.documentList()
                          .title("All Events (Chronological)")
                          .schemaType("event")
                          .filter('_type == "event"')
                          .defaultOrdering([{ field: "startDate", direction: "desc" }])
                      ),
                    S.listItem()
                      .title("Upcoming Events")
                      .schemaType("event")
                      .child(
                        S.documentList()
                          .title("Upcoming Events")
                          .schemaType("event")
                          .filter('_type == "event" && coalesce(endDate, startDate) >= now() && isPast != true')
                          .defaultOrdering([{ field: "startDate", direction: "asc" }])
                      ),
                    S.listItem()
                      .title("Past Events")
                      .schemaType("event")
                      .child(
                        S.documentList()
                          .title("Past Events")
                          .schemaType("event")
                          .filter('_type == "event" && (coalesce(endDate, startDate) < now() || isPast == true)')
                          .defaultOrdering([{ field: "startDate", direction: "desc" }])
                      ),
                  ])
              ),

            S.listItem()
              .title("Our Leadership")
              .schemaType("leadership")
              .child(S.documentTypeList("leadership").title("Pastors & Leaders")),

            S.listItem()
              .title("Groups & Fellowships")
              .schemaType("group")
              .child(S.documentTypeList("group").title("Community Groups")),

            S.listItem()
              .title("Announcements & Alerts")
              .schemaType("announcement")
              .child(S.documentTypeList("announcement").title("Announcements")),

            S.listItem()
              .title("Blog & Devotionals")
              .schemaType("blog")
              .child(S.documentTypeList("blog").title("Articles")),

            S.listItem()
              .title("Photo Gallery")
              .schemaType("gallery")
              .child(S.documentTypeList("gallery").title("Gallery Photos")),

            S.listItem()
              .title("House Fellowship Centers")
              .schemaType("houseFellowship")
              .child(S.documentTypeList("houseFellowship").title("Fellowship Centers")),

            S.divider(),

            // ── Online Giving & Donations ──
            S.listItem()
              .title("Online Giving & Donations")
              .schemaType("donation")
              .child(
                S.documentTypeList("donation")
                  .title("Verified Paystack Donations")
                  .defaultOrdering([{ field: "paidAt", direction: "desc" }])
              ),

            S.divider(),

            // ── Form Submissions & Pastoral Care ──
            S.listItem()
              .title("Testimonies")
              .schemaType("testimony")
              .child(S.documentTypeList("testimony").title("Testimonies & Praise Reports")),

            S.listItem()
              .title("Altar Call & Decisions")
              .schemaType("altarCall")
              .child(S.documentTypeList("altarCall").title("Altar Call Decisions")),

            S.listItem()
              .title("Prayer Requests")
              .schemaType("prayerRequest")
              .child(S.documentTypeList("prayerRequest").title("Prayer Requests")),

            S.listItem()
              .title("General Inquiries")
              .schemaType("generalInquiry")
              .child(S.documentTypeList("generalInquiry").title("General Inquiries")),

            S.divider(),

            S.listItem()
              .title("Pastors & Authors")
              .schemaType("author")
              .child(S.documentTypeList("author").title("Authors")),
          ]),
    }),
    visionTool(),
  ],

  schema: {
    types: schemaTypes,
  },

  document: {
    badges: (prev, context) => {
      if (PUBLISHABLE_TYPES.includes(context.schemaType)) {
        return [VisibilityStatusBadge, ...prev];
      }
      return prev;
    },
    actions: (prev, context) => {
      let actions = prev;
      if (context.schemaType === "event") {
        actions = actions.map((action) => {
          if (action.action === "publish") {
            return createFeaturedEventPublishAction(action);
          }
          return action;
        });
      }
      if (PUBLISHABLE_TYPES.includes(context.schemaType)) {
        return [...actions, createToggleVisibilityAction(context.schemaType)];
      }
      return actions;
    },
  },
});
