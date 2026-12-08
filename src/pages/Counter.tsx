import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Badge, Box, Button, Callout, Flex, Grid, Heading, IconButton, Link, RadioCards, Separator, Text, TextArea, TextField, Tooltip } from "@radix-ui/themes";
import TopBar from "../components/TopBar.tsx";
import SoundToggle, { useMuted } from "../components/SoundToggle.tsx";
import { Notice } from "./Shop.tsx";
import ParcelView from "../components/ParcelView.tsx";
import { PaperSwatch, StickerSwatch } from "../components/Swatches.tsx";
import { PAPERS, paperById } from "../wrap/papers.ts";
import { STICKERS } from "../wrap/stickers.ts";
import { DEFAULT_DESIGN, type Design, type Parcel, type Phase } from "../wrap/parcel.ts";
import { aisleOf } from "../catalogue.ts";
import { createGift } from "../api.ts";
import { onLink, onCrumb } from "../router.ts";
import { Breadcrumb } from "@teamofsilicons/silicon-ui/breadcrumb";
import { useItem } from "../useItem.ts";

// A starting wrap that suits what's inside.
function firstDesign(aisle: string): Design {
  const paper = aisle === "music" ? "red-gingham" : aisle === "films" ? "kraft-snow" : DEFAULT_DESIGN.paper;
  return { ...DEFAULT_DESIGN, paper, seed: 1 + Math.floor(Math.random() * 1e6) };
}

export default function Counter({ itemId }: { itemId: string }) {
  const { item, error } = useItem(itemId);
  const [design, setDesign] = useState<Design>(() => firstDesign(itemId[0] === "m" ? "music" : itemId[0] === "f" ? "films" : "books"));
  const [note, setNote] = useState("");
  const [mode, setMode] = useState<"edit" | "open">("edit");
  const [phase, setPhase] = useState<Phase>("wrapped");
  const [hint, setHint] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [muted, setMute] = useMuted();
  const parcel = useRef<Parcel | null>(null);

  useEffect(() => {
    if (item) document.title = `Wrapping ${item.title} · APOLLO`;
  }, [item]);

  const set = (patch: Partial<Design>) => setDesign((d) => ({ ...d, ...patch }));
  const one = item ? aisleOf(item.aisle).one : "gift";

  const caption = useMemo(() => {
    if (mode === "edit") return design.stickers.length ? "Drag a sticker to move it, tap to turn it, drag it off to peel it." : "This is how it'll arrive.";
    if (hint) return hint;
    if (phase === "open") return `And there's the ${one}.`;
    return "Tear the paper off.";
  }, [mode, hint, phase, design.stickers.length, one]);

  if (error || !item)
    return (
      <>
        <TopBar />
        <main>
          <Notice>{error || "Fetching it from the stockroom…"}</Notice>
        </main>
      </>
    );

  async function wrap() {
    setBusy(true);
    setProblem("");
    try {
      const { id } = await createGift({ item: { id: item!.id }, design, tag: { to: design.to, from: design.from, note } });
      setSent(`${location.origin}/g/${id}`);
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!sent) return;
    try {
      await navigator.clipboard.writeText(sent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* the link is still there to select */
    }
  }

  const share = () =>
    navigator
      .share?.({
        title: design.to ? `A gift for ${design.to}` : "A gift for you",
        text: `I wrapped a ${one} for you. Tear the paper off.`,
        url: sent!,
      })
      .catch(() => {});

  const tryIt = () => {
    setHint("");
    setPhase("tearing");
    setMode("open");
  };

  return (
    <>
      <TopBar current={item.aisle} />
      <main>
        <Grid columns={{ initial: "1", md: "minmax(0, 1fr) 420px" }}>
          <Flex asChild direction="column" p={{ initial: "3", md: "5" }} gap="3" position={{ initial: "relative", md: "sticky" }} top={{ initial: "0", md: "57px" }} height={{ initial: "70vh", md: "calc(100vh - 57px)" }} minWidth="0">
            <section aria-label="Your gift">
              <Flex justify="between" align="center" gap="3">
                <Breadcrumb includesCurrent={false} items={[{ label: item.title, href: `/item/${item.id}`, onClick: onCrumb }]} />
                <SoundToggle muted={muted} onChange={setMute} />
              </Flex>
              <Box flexGrow="1" minHeight="0">
                <ParcelView
                  item={item}
                  design={design}
                  mode={mode}
                  label={`A ${one} wrapped in ${paperById(design.paper).name.toLowerCase()}.`}
                  onDesign={(d) => setDesign((cur) => ({ ...cur, stickers: d.stickers }))}
                  onPhase={(p) => {
                    setPhase(p);
                    setHint("");
                  }}
                  onHint={setHint}
                  onReady={(p) => (parcel.current = p)}
                  sound={!muted}
                />
              </Box>
              <Flex direction="column" align="center" gap="3">
                <Text as="p" size="3" color="gray" align="center" aria-live="polite">
                  {caption}
                </Text>
                <Flex justify="center" gap="3" wrap="wrap">
                  {mode === "edit" ? (
                    <Button variant="soft" onClick={tryIt}>
                      Try opening it
                    </Button>
                  ) : (
                    <>
                      {phase === "tearing" && (
                        <Button variant="soft" onClick={() => parcel.current?.autoTear()}>
                          Tear it for me
                        </Button>
                      )}
                      <Button variant="soft" color="gray" onClick={() => setMode("edit")}>
                        Wrap it back up
                      </Button>
                    </>
                  )}
                </Flex>
              </Flex>
            </section>
          </Flex>

          <Box asChild>
            <aside>
              {sent ? (
                <Box p="5">
                  <Badge color="green" size="2">
                    Wrapped and ready
                  </Badge>
                  <Heading as="h1" size="7" mt="3">
                    Send it to {design.to || "them"}
                  </Heading>
                  <Text as="p" size="3" color="gray" mt="2">
                    They'll tear the paper off and find {item.title}, with your note and where to get it.
                  </Text>
                  <Flex gap="2" mt="5">
                    <Box flexGrow="1">
                      <TextField.Root size="3" readOnly value={sent} onFocus={(e) => e.target.select()} aria-label="Gift link" />
                    </Box>
                    <Button size="3" onClick={copy}>
                      {copied ? "Copied" : "Copy"}
                    </Button>
                  </Flex>
                  <Flex gap="2" wrap="wrap" mt="4">
                    {"share" in navigator && (
                      <Button size="3" onClick={share}>
                        Send it
                      </Button>
                    )}
                    <Button asChild size="3" variant="soft">
                      <a href={sent} target="_blank" rel="noreferrer">
                        Open it yourself <ArrowUpRight size={16} aria-hidden="true" />
                      </a>
                    </Button>
                    <Button asChild size="3" variant="soft">
                      <a href={sent.replace("/g/", "/sent/")} onClick={onLink}>
                        See their answer
                      </a>
                    </Button>
                  </Flex>
                  <Flex gap="4" mt="6" align="center">
                    <Button variant="ghost" color="gray" onClick={() => setSent(null)}>
                      Change the wrapping
                    </Button>
                    <Link href="/" onClick={onLink} color="gray" size="2">
                      Wrap something else
                    </Link>
                  </Flex>
                </Box>
              ) : (
                <>
                  <Box p="5">
                    <Heading as="h1" size="6">
                      The wrapping counter
                    </Heading>
                    <Text as="p" size="2" color="gray" mt="2">
                      Inside:{" "}
                      <Text weight="bold" highContrast>
                        {item.title}
                      </Text>
                      , {item.creator}. A {one}, wrapped your way.
                    </Text>
                  </Box>
                  <Separator size="4" />

                  <Step n={1} title="The paper" value={paperById(design.paper).name}>
                    <RadioCards.Root size="1" columns={{ initial: "4", sm: "6" }} gap="2" value={design.paper} onValueChange={(v) => set({ paper: v as Design["paper"] })} aria-label="The paper">
                      {PAPERS.map((p) => (
                        <RadioCards.Item key={p.id} value={p.id} aria-label={p.name} title={p.name}>
                          <PaperSwatch id={p.id} size={36} />
                        </RadioCards.Item>
                      ))}
                    </RadioCards.Root>
                  </Step>

                  <Step
                    n={2}
                    title="Stickers"
                    value={design.stickers.length ? `${design.stickers.length} on` : ""}
                    action={design.stickers.length ? { label: "Take them off", run: () => set({ stickers: [] }) } : undefined}
                  >
                    <Grid columns={{ initial: "4", sm: "6" }} gap="2">
                      {STICKERS.map((s) => (
                        <Tooltip key={s.id} content={s.name}>
                          <IconButton
                            size="4"
                            variant="soft"
                            color="gray"
                            aria-label={`Stick on: ${s.name}`}
                            disabled={design.stickers.length >= 14 || mode !== "edit"}
                            onClick={() => parcel.current?.addSticker(s.id)}
                          >
                            <StickerSwatch id={s.id} size={34} />
                          </IconButton>
                        </Tooltip>
                      ))}
                    </Grid>
                    <Text as="p" size="1" color="gray" mt="3">
                      Tap one to stick it on. On the gift, drag it to move it, tap it to turn it, or drag it off to peel it away.
                    </Text>
                  </Step>

                  <Step n={3} title="Who it's for, and a note">
                    <Grid columns="2" gap="3">
                      <Flex asChild direction="column" gap="1">
                        <label>
                          <Text size="2" weight="bold">
                            To
                          </Text>
                          <TextField.Root value={design.to} onChange={(e) => set({ to: e.target.value })} maxLength={24} placeholder="Their name" />
                        </label>
                      </Flex>
                      <Flex asChild direction="column" gap="1">
                        <label>
                          <Text size="2" weight="bold">
                            From
                          </Text>
                          <TextField.Root value={design.from} onChange={(e) => set({ from: e.target.value })} maxLength={24} placeholder="Your name" />
                        </label>
                      </Flex>
                    </Grid>
                    <Flex asChild direction="column" gap="1" mt="3">
                      <label>
                        <Flex justify="between">
                          <Text size="2" weight="bold">
                            A note, found inside
                          </Text>
                          <Text size="1" color="gray">
                            {note.length}/280
                          </Text>
                        </Flex>
                        <TextArea value={note} onChange={(e) => setNote(e.target.value)} maxLength={280} rows={3} resize="vertical" placeholder="I saw this and thought of you." />
                      </label>
                    </Flex>
                  </Step>

                  <Flex direction="column" gap="3" p="5">
                    {problem && (
                      <Callout.Root color="red">
                        <Callout.Text>{problem}</Callout.Text>
                      </Callout.Root>
                    )}
                    <Button size="4" onClick={wrap} loading={busy}>
                      Wrap it and get the link
                    </Button>
                  </Flex>
                </>
              )}
            </aside>
          </Box>
        </Grid>
      </main>
    </>
  );
}

function Step({
  n,
  title,
  value,
  action,
  children,
}: {
  n: number;
  title: string;
  value?: string;
  action?: { label: string; run: () => void };
  children: React.ReactNode;
}) {
  return (
    <>
      <Box asChild p="5">
        <section>
          <Flex align="center" gap="2" mb="4">
            <Badge variant="solid" radius="full">
              {n}
            </Badge>
            <Heading as="h2" size="3">
              {title}
            </Heading>
            {value && (
              <Text size="2" color="gray">
                {value}
              </Text>
            )}
            {action && (
              <Box ml="auto">
                <Button size="1" variant="ghost" color="gray" onClick={action.run}>
                  {action.label}
                </Button>
              </Box>
            )}
          </Flex>
          {children}
        </section>
      </Box>
      <Separator size="4" />
    </>
  );
}
