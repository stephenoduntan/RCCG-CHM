import { defineField, defineType } from "sanity";

export const donationType = defineType({
  name: "donation",
  title: "Online Giving & Donations",
  type: "document",
  fields: [
    defineField({
      name: "reference",
      title: "Paystack Transaction Reference",
      type: "string",
      readOnly: true,
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "donorName",
      title: "Donor Full Name",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "donorEmail",
      title: "Donor Email Address",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "amount",
      title: "Amount (Major Currency Unit)",
      type: "number",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "currency",
      title: "Currency",
      type: "string",
      initialValue: "NGN",
    }),
    defineField({
      name: "category",
      title: "Giving Category",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "subaccountCode",
      title: "Paystack Subaccount Code",
      type: "string",
      readOnly: true,
      description: "Resolved server-side Paystack subaccount (ACCT_...) or 'PRIMARY' if settled into main account.",
    }),
    defineField({
      name: "country",
      title: "Country",
      type: "string",
    }),
    defineField({
      name: "channel",
      title: "Payment Channel",
      type: "string",
    }),
    defineField({
      name: "status",
      title: "Verification Status",
      type: "string",
      options: {
        list: [
          { title: "Verified Success", value: "success" },
          { title: "Failed", value: "failed" },
          { title: "Pending", value: "pending" },
        ],
      },
      initialValue: "success",
    }),
    defineField({
      name: "paidAt",
      title: "Paid At",
      type: "datetime",
    }),
    defineField({
      name: "verifiedVia",
      title: "Logged Source",
      type: "string",
      readOnly: true,
    }),
  ],
  preview: {
    select: {
      donorName: "donorName",
      amount: "amount",
      currency: "currency",
      category: "category",
      status: "status",
      paidAt: "paidAt",
    },
    prepare({ donorName, amount, currency, category, status, paidAt }) {
      const formattedAmt = typeof amount === "number" ? amount.toLocaleString() : amount || "0";
      const dateLabel = paidAt ? new Date(paidAt).toLocaleDateString() : "";
      return {
        title: `${currency || "NGN"} ${formattedAmt} — ${donorName || "Anonymous"}`,
        subtitle: `${category || "Giving"} • ${(status || "success").toUpperCase()}${dateLabel ? ` • ${dateLabel}` : ""}`,
      };
    },
  },
});
