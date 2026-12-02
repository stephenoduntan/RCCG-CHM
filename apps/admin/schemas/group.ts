import { defineField, defineType } from "sanity";

export const groupType = defineType({
  name: "group",
  title: "Groups & Fellowships",
  type: "document",
  fields: [
    defineField({
      name: "isPublished",
      title: "Published Status (Visible on Website)",
      type: "boolean",
      initialValue: true,
      description: "Toggle OFF to unpublish and hide this group from the public website without deleting it.",
    }),
    defineField({
      name: "name",
      title: "Group / Fellowship Name",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "slug",
      title: "Slug",
      type: "slug",
      options: { source: "name", maxLength: 96 },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "tagline",
      title: "Short Tagline",
      type: "string",
      placeholder: "e.g. Community at your doorstep",
    }),
    defineField({
      name: "watermarkLine1",
      title: "Background Watermark (Line 1)",
      type: "string",
      placeholder: "e.g. HOUSE",
    }),
    defineField({
      name: "watermarkLine2",
      title: "Background Watermark (Line 2)",
      type: "string",
      placeholder: "e.g. CELLS",
    }),
    defineField({
      name: "description",
      title: "Group Description",
      type: "text",
      rows: 4,
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "schedule",
      title: "Meeting Schedule",
      type: "string",
      placeholder: "e.g. Every Sunday, 5:00 PM – 6:00 PM",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "image",
      title: "Group Banner / Photo",
      type: "image",
      options: { hotspot: true },
    }),
    defineField({
      name: "imageUrl",
      title: "Group Image URL / Path (Alternative)",
      type: "string",
      placeholder: "/images/groups/house fellowship.webp or https://...",
    }),
    defineField({
      name: "link",
      title: "Join Group External URL (Optional)",
      type: "string",
      placeholder: "https://facebook.com/... or https://chat.whatsapp.com/...",
      description:
        "If provided, a 'Join Group' button opening in a new tab will appear on this card. Leave blank to hide the button.",
    }),
    defineField({
      name: "isImageLeft",
      title: "Place Image on Left (Alternating Layout)",
      type: "boolean",
      initialValue: false,
    }),
    defineField({
      name: "order",
      title: "Display Order",
      type: "number",
      initialValue: 1,
    }),
  ],
  preview: {
    select: {
      title: "name",
      subtitle: "schedule",
      media: "image",
      isPublished: "isPublished",
    },
    prepare({ title, subtitle, media, isPublished }) {
      const statusLabel = isPublished === false ? "[Unpublished / Draft] " : "";
      return {
        title: `${statusLabel}${title || "Untitled Group"}`,
        subtitle: `${isPublished === false ? "Draft • " : "Published • "}${subtitle || "Group"}`,
        media,
      };
    },
  },
});
