import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Drawer,
  IconButton,
  InputAdornment,
  List,
  ListItemButton,
  ListItemText,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import {
  AddComment as NewChatIcon,
  AutoAwesome as AssistantIcon,
  Delete as DeleteIcon,
  Menu as MenuIcon,
  Search as SearchIcon,
  Send as SendIcon,
  EditOutlined as RenameIcon,
  ArrowUpward as OlderIcon,
  Replay as RetryIcon,
} from "@mui/icons-material";
import { api } from "../api/client";

type SaleDraft = {
  type: "sale_draft";
  draft_id: string;
  expires_at: string;
  customer_name: string;
  lines: { item_name: string; quantity: number; unit_price: number; line_total: number; gst_rate: number }[];
  total_amount: number;
  status: string;
  sale_id?: number;
};

type BusinessDraft = {
  type: "business_draft";
  draft_id: string;
  module: string;
  action: string;
  expires_at: string;
  preview: Record<string, string | number | null>;
  status: string;
  target_id?: number;
};

type ChatMessage = {
  id: number | string;
  role: "user" | "assistant";
  content: string;
  submitted_content?: string | null;
  request_id?: string | null;
  metadata?: {
    action?: SaleDraft | BusinessDraft;
    action_update?: { draft_id: string; status: string; sale_id?: number; target_id?: number };
    clarification?: { question: string; choices?: { label: string; value: string }[] };
    [key: string]: unknown;
  } | null;
  created_at?: string;
};

type Conversation = {
  id: number;
  title: string;
  created_at: string;
  updated_at: string;
  last_message_at: string;
  message_count: number;
};

const QUICK_PROMPTS = [
  "Show today's sales.",
  "Analyse this month's profit.",
  "Check low-stock products.",
  "Show Rahul's purchase history.",
  "Compare this month with last month.",
  "Forecast next month's sales.",
  "Research competitors.",
  "Help me record a new sale.",
];

function InlineMarkdown({ text }: { text: string }) {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return (
    <>
      {tokens.map((token, index) => {
        if (token.startsWith("**") && token.endsWith("**")) return <strong key={index}>{token.slice(2, -2)}</strong>;
        if (token.startsWith("`") && token.endsWith("`")) return <code key={index}>{token.slice(1, -1)}</code>;
        if (token.startsWith("*") && token.endsWith("*")) return <em key={index}>{token.slice(1, -1)}</em>;
        return <React.Fragment key={index}>{token}</React.Fragment>;
      })}
    </>
  );
}

function MarkdownMessage({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      index += 1;
      continue;
    }

    if (line.includes("|") && index + 1 < lines.length && /^\s*\|?[\s:|-]+\|?\s*$/.test(lines[index + 1])) {
      const parseCells = (row: string) => row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
      const headings = parseCells(line);
      index += 2;
      const rows: string[][] = [];
      while (index < lines.length && lines[index].includes("|")) rows.push(parseCells(lines[index++]));
      blocks.push(
        <Box key={`table-${blocks.length}`} sx={{ maxWidth: "100%", overflowX: "auto", my: 1 }}>
          <Table size="small" sx={{ minWidth: 360 }}>
            <TableHead><TableRow>{headings.map((cell, i) => <TableCell key={i}><strong><InlineMarkdown text={cell} /></strong></TableCell>)}</TableRow></TableHead>
            <TableBody>{rows.map((row, rowIndex) => <TableRow key={rowIndex}>{headings.map((_, cellIndex) => <TableCell key={cellIndex}><InlineMarkdown text={row[cellIndex] || ""} /></TableCell>)}</TableRow>)}</TableBody>
          </Table>
        </Box>,
      );
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      blocks.push(<Typography key={index} variant={heading[1].length === 1 ? "h6" : "subtitle1"} sx={{ mt: 1, fontWeight: 700 }}><InlineMarkdown text={heading[2]} /></Typography>);
      index += 1;
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\s*[-*]\s+/.test(lines[index])) items.push(lines[index++].replace(/^\s*[-*]\s+/, ""));
      blocks.push(<Box component="ul" key={`list-${blocks.length}`} sx={{ my: 0.5, pl: 2.5 }}>{items.map((item, itemIndex) => <li key={itemIndex}><Typography variant="body2"><InlineMarkdown text={item} /></Typography></li>)}</Box>);
      continue;
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\s*\d+\.\s+/.test(lines[index])) items.push(lines[index++].replace(/^\s*\d+\.\s+/, ""));
      blocks.push(<Box component="ol" key={`ordered-${blocks.length}`} sx={{ my: 0.5, pl: 2.5 }}>{items.map((item, itemIndex) => <li key={itemIndex}><Typography variant="body2"><InlineMarkdown text={item} /></Typography></li>)}</Box>);
      continue;
    }

    blocks.push(<Typography key={index} variant="body2" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}><InlineMarkdown text={line} /></Typography>);
    index += 1;
  }
  return <Stack spacing={0.5}>{blocks}</Stack>;
}

function SaleConfirmationCard({
  draft,
  busy,
  onConfirm,
  onCancel,
}: {
  draft: SaleDraft;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const status = draft.status.toLowerCase();
  return (
    <Paper variant="outlined" sx={{ mt: 1.5, p: 2, maxWidth: 560, borderColor: status === "pending" ? "primary.main" : "divider" }}>
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Sale confirmation</Typography>
        <Typography variant="caption" color={status === "pending" ? "warning.main" : "text.secondary"} sx={{ textTransform: "capitalize" }}>{status}</Typography>
      </Stack>
      <Typography variant="body2" sx={{ mt: 1 }}>Customer: <strong>{draft.customer_name}</strong></Typography>
      {draft.lines.map((line, index) => (
        <Stack key={`${line.item_name}-${index}`} direction="row" sx={{ justifyContent: "space-between", gap: 2, mt: 0.75 }}>
          <Typography variant="body2">{line.quantity} × {line.item_name} @ ₹{line.unit_price}{line.gst_rate > 0 ? ` + GST ${line.gst_rate}%` : ""}</Typography>
          <Typography variant="body2" sx={{ whiteSpace: "nowrap" }}>₹{line.line_total.toFixed(2)}</Typography>
        </Stack>
      ))}
      <Stack direction="row" sx={{ justifyContent: "space-between", mt: 1.5, pt: 1, borderTop: 1, borderColor: "divider" }}>
        <Typography sx={{ fontWeight: 700 }}>Total</Typography>
        <Typography sx={{ fontWeight: 700 }}>₹{draft.total_amount.toFixed(2)}</Typography>
      </Stack>
      {draft.sale_id && <Typography variant="caption" color="text.secondary">Recorded sale #{draft.sale_id}</Typography>}
      {draft.status === "PENDING" && (
        <Stack direction="row" sx={{ gap: 1, mt: 1.5 }}>
          <Button variant="contained" size="small" disabled={busy} onClick={onConfirm}>{busy ? "Recording…" : "Confirm Sale"}</Button>
          <Button size="small" disabled={busy} onClick={onCancel}>Cancel</Button>
        </Stack>
      )}
    </Paper>
  );
}

function BusinessActionCard({
  draft,
  busy,
  onConfirm,
  onCancel,
}: {
  draft: BusinessDraft;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Paper variant="outlined" sx={{ mt: 1.5, p: 2, maxWidth: 560, borderColor: draft.status === "PENDING" ? "primary.main" : "divider" }}>
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, textTransform: "capitalize" }}>
          {draft.module.replaceAll("_", " ")} · {draft.action.replaceAll("_", " ")}
        </Typography>
        <Typography variant="caption" color={draft.status === "PENDING" ? "warning.main" : "text.secondary"} sx={{ textTransform: "capitalize" }}>
          {draft.status.toLowerCase()}
        </Typography>
      </Stack>
      <Stack spacing={0.5} sx={{ mt: 1 }}>
        {Object.entries(draft.preview).map(([key, value]) => (
          <Typography variant="body2" key={key}>
            <strong>{key.replaceAll("_", " ")}:</strong> {value ?? "—"}
          </Typography>
        ))}
      </Stack>
      {draft.target_id && <Typography variant="caption" color="text.secondary">Record #{draft.target_id}</Typography>}
      {draft.status === "PENDING" && (
        <Stack direction="row" sx={{ gap: 1, mt: 1.5 }}>
          <Button variant="contained" size="small" disabled={busy} onClick={onConfirm}>{busy ? "Saving…" : "Confirm"}</Button>
          <Button size="small" disabled={busy} onClick={onCancel}>Cancel</Button>
        </Stack>
      )}
    </Paper>
  );
}

function dateBucket(value: string): string {
  const date = new Date(value);
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const itemStart = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const days = Math.floor((todayStart.getTime() - itemStart.getTime()) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return "Previous 7 days";
  return "Older";
}

export function AIAssistant() {
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down("md"));
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationPage, setConversationPage] = useState(1);
  const [hasMoreConversations, setHasMoreConversations] = useState(false);
  const [search, setSearch] = useState("");
  const [activeConversation, setActiveConversation] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasOlderMessages, setHasOlderMessages] = useState(false);
  const [olderCursor, setOlderCursor] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [sending, setSending] = useState(false);
  const [busyDraft, setBusyDraft] = useState("");
  const [error, setError] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<Conversation | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Conversation | null>(null);
  const [failedRequestId, setFailedRequestId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const refreshConversations = useCallback(async (page = 1, append = false, searchText = search) => {
    const { data } = await api.get("/ai/conversations", {
      params: { search: searchText, page, page_size: 30 },
    });
    setConversations((current) => append ? [...current, ...data.items] : data.items);
    setConversationPage(page);
    setHasMoreConversations(data.has_more);
  }, [search]);

  useEffect(() => {
    refreshConversations(1, false, search).catch((err) => {
      setError(err?.response?.data?.detail || "Could not load conversation history.");
    });
  }, [refreshConversations, search]);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  const loadConversation = async (conversationId: number) => {
    setActiveConversation(conversationId);
    setHistoryOpen(false);
    setLoadingHistory(true);
    setError("");
    try {
      const { data } = await api.get(`/ai/conversations/${conversationId}/messages`, { params: { limit: 50 } });
      setMessages(data.items);
      setHasOlderMessages(data.has_more);
      setOlderCursor(data.next_before_id);
      setFailedRequestId(null);
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Could not load this conversation.");
    } finally {
      setLoadingHistory(false);
    }
  };

  const startNewChat = async () => {
    setError("");
    try {
      const { data } = await api.post("/ai/conversations", {});
      setConversations((current) => [data, ...current.filter((item) => item.id !== data.id)]);
      setActiveConversation(data.id);
      setMessages([]);
      setHasOlderMessages(false);
      setOlderCursor(null);
      setFailedRequestId(null);
      setHistoryOpen(false);
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Could not start a new conversation.");
    }
  };

  const loadOlderMessages = async () => {
    if (!activeConversation || !olderCursor || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const { data } = await api.get(`/ai/conversations/${activeConversation}/messages`, {
        params: { before_id: olderCursor, limit: 50 },
      });
      setMessages((current) => [...data.items, ...current]);
      setHasOlderMessages(data.has_more);
      setOlderCursor(data.next_before_id);
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Could not load older messages.");
    } finally {
      setLoadingOlder(false);
    }
  };

  const sendMessage = async (text = input, retryRequestId?: string, displayContent?: string) => {
    const content = text.trim();
    if (!content || sending) return;
    setError("");
    let conversationId = activeConversation;
    let currentRequestId = retryRequestId;
    try {
      if (!conversationId) {
        const { data } = await api.post("/ai/conversations", {});
        conversationId = data.id;
        setActiveConversation(data.id);
        setConversations((current) => [data, ...current]);
      }
      const requestId = currentRequestId || crypto.randomUUID();
      currentRequestId = requestId;
      const optimisticId = `local-${requestId}`;
      if (!retryRequestId) {
        setMessages((current) => [...current, {
          id: optimisticId,
          role: "user",
          content: displayContent || content,
          submitted_content: content,
          request_id: requestId,
        }]);
      }
      setInput("");
      setSending(true);
      setFailedRequestId(null);
      const { data } = await api.post(
        `/ai/conversations/${conversationId}/messages`,
        { content, request_id: requestId, display_content: displayContent || null },
        { timeout: 90_000 },
      );
      const actionUpdate = data.assistant_message.metadata?.action_update;
      setMessages((current) => [
        ...current
          .filter((message) => message.id !== optimisticId)
          .map((message) => actionUpdate && message.metadata?.action?.draft_id === actionUpdate.draft_id
            ? {
              ...message,
              metadata: {
                ...message.metadata!,
                action: {
                  ...message.metadata!.action!,
                  status: actionUpdate.status,
                  sale_id: actionUpdate.sale_id,
                  target_id: actionUpdate.target_id,
                },
              },
            }
            : message),
        data.user_message,
        data.assistant_message,
      ]);
      await refreshConversations(1, false);
    } catch (err: any) {
      if (currentRequestId) setFailedRequestId(currentRequestId);
      setError(err?.response?.data?.detail || "The assistant could not respond. Your message is saved; retry when ready.");
      if (!retryRequestId && activeConversation === null) {
        // If conversation creation failed, keep the typed text available.
        setInput(content);
      }
    } finally {
      setSending(false);
    }
  };

  const retryMessage = () => {
    if (!failedRequestId) return;
    const failed = messages.find((message) => message.request_id === failedRequestId);
    if (failed) void sendMessage(failed.submitted_content || failed.content, failedRequestId);
  };

  const updateDraft = async (draft: SaleDraft, confirm: boolean) => {
    setBusyDraft(draft.draft_id);
    setError("");
    try {
      const { data } = confirm
        ? await api.post(`/ai/sales/drafts/${draft.draft_id}/confirm`)
        : await api.delete(`/ai/sales/drafts/${draft.draft_id}`);
      if (data.message) {
        setMessages((current) => [
          ...current.map((message) => message.metadata?.action?.draft_id === draft.draft_id
            ? { ...message, metadata: { ...message.metadata, action: { ...message.metadata.action!, status: data.status } } }
            : message),
          data.message,
        ]);
      } else {
        await loadConversation(activeConversation!);
      }
      await refreshConversations(1, false);
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Could not update this sale draft. Retry or reload the conversation.");
      if (err?.response?.status === 410 || err?.response?.status === 409) {
        await loadConversation(activeConversation!);
      }
    } finally {
      setBusyDraft("");
    }
  };

  const updateBusinessDraft = async (draft: BusinessDraft, confirm: boolean) => {
    setBusyDraft(draft.draft_id);
    setError("");
    try {
      const { data } = confirm
        ? await api.post(`/ai/actions/drafts/${draft.draft_id}/confirm`)
        : await api.delete(`/ai/actions/drafts/${draft.draft_id}`);
      if (data.message) {
        setMessages((current) => [
          ...current.map((message) => message.metadata?.action?.draft_id === draft.draft_id
            ? {
              ...message,
              metadata: {
                ...message.metadata!,
                action: {
                  ...message.metadata!.action!,
                  status: data.status,
                  target_id: data.target_id,
                },
              },
            }
            : message),
          data.message,
        ]);
      } else if (activeConversation) {
        await loadConversation(activeConversation);
      }
      await refreshConversations(1, false);
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Could not update this action draft.");
      if ((err?.response?.status === 410 || err?.response?.status === 409) && activeConversation) {
        await loadConversation(activeConversation);
      }
    } finally {
      setBusyDraft("");
    }
  };

  const renameConversation = async () => {
    if (!renameTarget) return;
    try {
      const { data } = await api.patch(`/ai/conversations/${renameTarget.id}`, { title: renameValue });
      setConversations((current) => current.map((item) => item.id === data.id ? { ...item, ...data } : item));
      setRenameTarget(null);
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Could not rename conversation.");
    }
  };

  const deleteConversation = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/ai/conversations/${deleteTarget.id}`);
      setConversations((current) => current.filter((item) => item.id !== deleteTarget.id));
      if (activeConversation === deleteTarget.id) {
        setActiveConversation(null);
        setMessages([]);
        setHasOlderMessages(false);
      }
      setDeleteTarget(null);
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Could not delete conversation.");
    }
  };

  const groupedConversations = useMemo(() => {
    const groups: Record<string, Conversation[]> = {
      Today: [],
      Yesterday: [],
      "Previous 7 days": [],
      Older: [],
    };
    conversations.forEach((conversation) => groups[dateBucket(conversation.last_message_at)].push(conversation));
    return groups;
  }, [conversations]);

  const currentConversation = conversations.find((item) => item.id === activeConversation);
  const lastMessage = messages[messages.length - 1];
  const canRetryLast = Boolean(lastMessage?.role === "user" && lastMessage.request_id && !sending);

  const historyPanel = (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", p: 1.5 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>History</Typography>
        <Tooltip title="New chat"><IconButton size="small" aria-label="New chat" onClick={() => void startNewChat()}><NewChatIcon /></IconButton></Tooltip>
      </Stack>
      <Box sx={{ px: 1.5, pb: 1 }}>
        <TextField
          size="small"
          fullWidth
          placeholder="Search chats"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }}
        />
      </Box>
      <Divider />
      <Box sx={{ flex: 1, overflowY: "auto", px: 0.75 }}>
        {Object.entries(groupedConversations).map(([group, entries]) => entries.length > 0 && (
          <Box key={group}>
            <Typography variant="overline" color="text.secondary" sx={{ px: 1.25, pt: 1.5, display: "block" }}>{group}</Typography>
            <List dense disablePadding>
              {entries.map((conversation) => (
                <ListItemButton
                  key={conversation.id}
                  selected={activeConversation === conversation.id}
                  onClick={() => void loadConversation(conversation.id)}
                  sx={{ borderRadius: 1.5, px: 1.25, py: 0.5, mb: 0.25 }}
                >
                  <ListItemText
                    primary={<Typography variant="body2" noWrap>{conversation.title}</Typography>}
                    secondary={<Typography variant="caption" color="text.secondary" noWrap>{conversation.message_count ? `${Math.ceil(conversation.message_count / 2)} messages` : "No messages yet"}</Typography>}
                  />
                  <Tooltip title="Rename">
                    <IconButton
                      size="small"
                      aria-label={`Rename ${conversation.title}`}
                      onClick={(event) => { event.stopPropagation(); setRenameTarget(conversation); setRenameValue(conversation.title); }}
                    ><RenameIcon fontSize="small" /></IconButton>
                  </Tooltip>
                  <Tooltip title="Delete">
                    <IconButton
                      size="small"
                      aria-label={`Delete ${conversation.title}`}
                      onClick={(event) => { event.stopPropagation(); setDeleteTarget(conversation); }}
                    ><DeleteIcon fontSize="small" /></IconButton>
                  </Tooltip>
                </ListItemButton>
              ))}
            </List>
          </Box>
        ))}
        {!conversations.length && <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>No conversations yet.</Typography>}
        {hasMoreConversations && (
          <Button fullWidth size="small" onClick={() => void refreshConversations(conversationPage + 1, true)}>
            Load older conversations
          </Button>
        )}
      </Box>
    </Box>
  );

  return (
    <Box sx={{ height: { xs: "calc(100dvh - 158px)", md: "calc(100dvh - 132px)" }, minHeight: 480, display: "flex", overflow: "hidden", border: 1, borderColor: "divider", borderRadius: 2, bgcolor: "background.paper" }}>
      {!mobile && <Box sx={{ width: 292, flexShrink: 0, borderRight: 1, borderColor: "divider" }}>{historyPanel}</Box>}
      {mobile && <Drawer anchor="left" open={historyOpen} onClose={() => setHistoryOpen(false)} slotProps={{ paper: { sx: { width: 300 } } }}>{historyPanel}</Drawer>}
      <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", px: { xs: 1.5, sm: 2.5 }, py: 1.25, borderBottom: 1, borderColor: "divider" }}>
          {mobile && <IconButton aria-label="Open chat history" onClick={() => setHistoryOpen(true)}><MenuIcon /></IconButton>}
          <AssistantIcon color="primary" />
          <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }} noWrap>{currentConversation?.title || "AI Business Assistant"}</Typography>
            <Typography variant="caption" color="text.secondary">Business data assistant · sales are only recorded after confirmation</Typography>
          </Box>
          <Button startIcon={<NewChatIcon />} onClick={() => void startNewChat()} size="small">New Chat</Button>
        </Stack>

        <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: { xs: 1.5, sm: 3, md: 5 }, py: 2 }}>
          {loadingHistory ? (
            <Stack sx={{ alignItems: "center", justifyContent: "center", height: "100%" }}><CircularProgress size={28} /></Stack>
          ) : !messages.length ? (
            <Stack spacing={2} sx={{ alignItems: "center", justifyContent: "center", minHeight: "100%", maxWidth: 760, mx: "auto", textAlign: "center" }}>
              <Avatar sx={{ bgcolor: "primary.main", width: 54, height: 54 }}><AssistantIcon /></Avatar>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>What would you like to know?</Typography>
              <Typography variant="body2" color="text.secondary">Ask about sales, customers, stock, or prepare a sale for your confirmation.</Typography>
              <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 1, pt: 1 }}>
                {QUICK_PROMPTS.map((prompt) => <Button key={prompt} variant="outlined" size="small" onClick={() => void sendMessage(prompt)}>{prompt}</Button>)}
              </Box>
            </Stack>
          ) : (
            <Box sx={{ maxWidth: 860, mx: "auto" }}>
              {hasOlderMessages && (
                <Box sx={{ textAlign: "center", mb: 2 }}>
                  <Button size="small" startIcon={loadingOlder ? <CircularProgress size={14} /> : <OlderIcon />} onClick={() => void loadOlderMessages()} disabled={loadingOlder}>Load older messages</Button>
                </Box>
              )}
              {messages.map((message) => {
                const draft = message.metadata?.action;
                return (
                  <Box key={message.id} sx={{ display: "flex", justifyContent: message.role === "user" ? "flex-end" : "flex-start", mb: 2.25, gap: 1 }}>
                    {message.role === "assistant" && <Avatar sx={{ width: 30, height: 30, bgcolor: "primary.main", mt: 0.25 }}><AssistantIcon fontSize="small" /></Avatar>}
                    <Box sx={{ maxWidth: { xs: "92%", sm: "82%" }, minWidth: 0, px: message.role === "user" ? 1.75 : 0, py: message.role === "user" ? 1.25 : 0, borderRadius: message.role === "user" ? 2 : 0, bgcolor: message.role === "user" ? "action.hover" : "transparent" }}>
                      <MarkdownMessage content={message.content} />
                      {draft?.type === "sale_draft" && (
                        <SaleConfirmationCard
                          draft={draft}
                          busy={busyDraft === draft.draft_id}
                          onConfirm={() => void updateDraft(draft, true)}
                          onCancel={() => void updateDraft(draft, false)}
                        />
                      )}
                      {draft?.type === "business_draft" && (
                        <BusinessActionCard
                          draft={draft}
                          busy={busyDraft === draft.draft_id}
                          onConfirm={() => void updateBusinessDraft(draft, true)}
                          onCancel={() => void updateBusinessDraft(draft, false)}
                        />
                      )}
                      {message.metadata?.clarification?.choices?.length ? (
                        <Paper variant="outlined" sx={{ mt: 1.5, p: 1.5, maxWidth: 560 }}>
                          <Typography variant="caption" color="text.secondary">Choose an option to continue:</Typography>
                          <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1, mt: 1 }}>
                            {message.metadata.clarification.choices.map((choice, choiceIndex) => (
                              <Button
                                key={`${choice.value}-${choiceIndex}`}
                                variant="outlined"
                                size="small"
                                disabled={sending}
                                onClick={() => void sendMessage(choice.value, undefined, choice.label)}
                              >
                                {choice.label}
                              </Button>
                            ))}
                          </Stack>
                        </Paper>
                      ) : null}
                      {message === lastMessage && canRetryLast && (
                        <Button size="small" startIcon={<RetryIcon />} onClick={retryMessage} sx={{ mt: 1 }}>Retry response</Button>
                      )}
                    </Box>
                  </Box>
                );
              })}
              {sending && <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 2, color: "text.secondary" }}><CircularProgress size={16} /><Typography variant="body2">Checking your business data…</Typography></Stack>}
              <div ref={endRef} />
            </Box>
          )}
        </Box>

        {error && <Alert severity="error" onClose={() => setError("")} sx={{ mx: { xs: 1.5, sm: 3 }, mb: 1 }}>{error}</Alert>}
        <Box
          component="form"
          onSubmit={(event) => { event.preventDefault(); void sendMessage(); }}
          sx={{ p: { xs: 1.25, sm: 2 }, pt: 1, borderTop: 1, borderColor: "divider", bgcolor: "background.paper" }}
        >
          <Stack direction="row" spacing={1} sx={{ alignItems: "flex-end", maxWidth: 860, mx: "auto" }}>
            <TextField
              fullWidth
              multiline
              minRows={1}
              maxRows={6}
              placeholder="Ask about your business… (Enter to send, Shift+Enter for a new line)"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void sendMessage();
                }
              }}
              disabled={sending}
              slotProps={{ htmlInput: { "aria-label": "Message the AI assistant" } }}
            />
            <Tooltip title="Send message">
              <span><IconButton type="submit" color="primary" aria-label="Send message" disabled={!input.trim() || sending}><SendIcon /></IconButton></span>
            </Tooltip>
          </Stack>
        </Box>
      </Box>

      <Dialog open={Boolean(renameTarget)} onClose={() => setRenameTarget(null)} fullWidth maxWidth="xs">
        <DialogTitle>Rename conversation</DialogTitle>
        <DialogContent><TextField autoFocus fullWidth label="Conversation title" value={renameValue} onChange={(event) => setRenameValue(event.target.value)} sx={{ mt: 1 }} /></DialogContent>
        <DialogActions><Button onClick={() => setRenameTarget(null)}>Cancel</Button><Button onClick={() => void renameConversation()} disabled={!renameValue.trim()}>Save</Button></DialogActions>
      </Dialog>
      <Dialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} fullWidth maxWidth="xs">
        <DialogTitle>Delete conversation?</DialogTitle>
        <DialogContent><Typography variant="body2">This permanently removes “{deleteTarget?.title}” and its messages. Any pending sale draft in it will be cancelled.</Typography></DialogContent>
        <DialogActions><Button onClick={() => setDeleteTarget(null)}>Keep conversation</Button><Button color="error" onClick={() => void deleteConversation()}>Delete</Button></DialogActions>
      </Dialog>
    </Box>
  );
}
