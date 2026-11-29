/** Display labels for AiUsageLog.feature values. Unknown features fall back to the raw key. */
export const AiFeatureOptions: { id: string; label: string }[] = [
  { id: "assistant", label: "AI assistant" },
  { id: "bid_analysis", label: "Bid analysis" },
  { id: "consultation_comments", label: "Consultation comment summary" },
  { id: "document_analysis", label: "Document analysis" },
  { id: "document_qa", label: "Document Q&A" },
  { id: "embedding", label: "Embeddings" },
  { id: "match", label: "AI matching" },
  { id: "opportunity_embedding", label: "Opportunity embeddings" },
  { id: "price", label: "Price recommendation" },
  { id: "project_embedding", label: "Project embeddings" },
  { id: "proposal", label: "Proposal generation" },
  { id: "proposal_section", label: "Proposal section" },
  { id: "requirements", label: "Requirements extraction" },
  { id: "search", label: "AI search" },
  { id: "summary", label: "Tender summary" },
];
