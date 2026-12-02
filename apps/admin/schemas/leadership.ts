import { defineField, defineType } from "sanity";

export const leadershipType = defineType({
  name: "leadership",
  title: "Church Leadership & Pastors",
  type: "document",
  fields: [
    defineField({
      name: "isPublished",
      title: "Published Status (Visible on Website)",
      type: "boolean",
      initialValue: true,
      description: "Toggle OFF to unpublish and hide this leader from the public website without deleting it.",
    }),
    defineField({
      name: "name",
      title: "Full Name",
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
      name: "role",
      title: "Pastoral Role / Title",
      type: "string",
      placeholder: "e.g. Pastor in Charge of Province / Lead Pastor",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "category",
      title: "Leadership Category",
      type: "string",
      options: {
        list: [
          { title: "Provincial Leaders", value: "provincial" },
          { title: "Parish Leaders", value: "parish" },
          { title: "Board of Ministers", value: "ministers" },
          { title: "Ministry Directors", value: "directors" },
        ],
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "image",
      title: "Portrait Photo",
      type: "image",
      options: { hotspot: true },
    }),
    defineField({
      name: "imageUrl",
      title: "Image URL / Path (Alternative)",
      type: "string",
      placeholder: "/images/pastor-fred.png or https://...",
    }),
    defineField({
      name: "bio",
      title: "Biography",
      type: "richText",
      description: "Standard rich text editor with headings, formatted text, and quote/scripture callouts.",
    }),
    defineField({
      name: "order",
      title: "Display Order Rank",
      type: "number",
      initialValue: 1,
    }),
  ],
  preview: {
    select: {
      title: "name",
      subtitle: "role",
      media: "image",
      isPublished: "isPublished",
    },
    prepare({ title, subtitle, media, isPublished }) {
      const statusPrefix = isPublished === false ? "[Unpublished / Draft] " : "";
      return {
        title: `${statusPrefix}${title || "Untitled Leader"}`,
        subtitle: `${isPublished === false ? "Draft • " : "Published • "}${subtitle || "Leader"}`,
        media,
      };
    },
  },
});

