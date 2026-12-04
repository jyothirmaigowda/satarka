export const SAMPLE_DOCUMENT_CASES = [
  {
    tenderId: "TND-2026-101",
    label: "Bid-rigging example",
    documents: [
      { label: "BOQ CSV", href: "/samples/boq-tnd-2026-101.csv" },
      { label: "GST invoice", href: "/samples/gst-invoice-tnd-2026-101.json" },
    ],
  },
  {
    tenderId: "TND-2026-102",
    label: "Bill-inflation example",
    documents: [
      { label: "BOQ CSV", href: "/samples/boq-tnd-2026-102.csv" },
      { label: "GST invoice", href: "/samples/gst-invoice-tnd-2026-102.json" },
    ],
  },
  {
    tenderId: "TND-2026-103",
    label: "Duplicate-invoice example",
    documents: [
      { label: "BOQ CSV", href: "/samples/boq-tnd-2026-103.csv" },
      { label: "GST invoice", href: "/samples/gst-invoice-tnd-2026-103.json" },
      { label: "Duplicate invoice", href: "/samples/gst-invoice-tnd-2026-103-duplicate.json" },
    ],
  },
  {
    tenderId: "TND-2026-104",
    label: "Benign example",
    documents: [
      { label: "BOQ CSV", href: "/samples/boq-tnd-2026-104.csv" },
      { label: "GST invoice", href: "/samples/gst-invoice-tnd-2026-104.json" },
      { label: "Corrigendum", href: "/samples/corrigendum-tnd-2026-104.json" },
    ],
  },
] as const;
