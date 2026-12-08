import { useEffect, useRef, useState } from "react";
import { Badge, Blockquote, Box, Button, Card, Container, Flex, Grid, Heading, Text } from "@radix-ui/themes";
import ParcelView from "../components/ParcelView.tsx";
import TopBar from "../components/TopBar.tsx";
import SoundToggle, { useMuted } from "../components/SoundToggle.tsx";
import { Cover } from "../components/Shelf.tsx";
import { Notice, WhereToGet } from "./Shop.tsx";
import { getGift, markOpened, sendVerdict } from "../api.ts";
import ReactionCards from "../components/ReactionCards.tsx";
import { aisleOf } from "../catalogue.ts";
import { onLink } from "../router.ts";
import type { Design, Parcel, Phase } from "../wrap/parcel.ts";
import type { Gift, Verdict } from "../types.ts";

export default function Unwrap({ id }: { id: string }) {
  const [gift, setGift] = useState<Gift | null>(null);
  const [error, setError] = useState("");
  const [phase, setPhase] = useState<Phase>("wrapped");
  const [hint, setHint] = useState("");
  const [muted, setMute] = useMuted();
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const parcel = useRef<Parcel | null>(null);
  const reveal = useRef<HTMLElement>(null);

  useEffect(() => {
    getGift(id).then(
      (g) => {
        setGift(g);
        setVerdict(g.verdict?.pick ?? null);
        setPhase("tearing");
        document.title = g.tag.to ? `${g.tag.to}, a gift for you · APOLLO` : "A gift for you · APOLLO";
      },
      (e) => setError(e.message),
    );
  }, [id]);

  useEffect(() => {
    if (phase !== "open" || !gift) return;
    markOpened(gift.id).catch(() => {});
    const t = setTimeout(() => reveal.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), gift.item.aisle === "music" ? 2600 : 1900);
    return () => clearTimeout(t);
  }, [phase, gift]);

  if (error || !gift)
    return (
      <>
        <TopBar />
        <main>
          <Notice>{error || "Fetching your gift…"}</Notice>
          {error && (
            <Flex justify="center">
              <Button asChild size="3">
                <a href="/" onClick={onLink}>
                  Visit the shop
                </a>
              </Button>
            </Flex>
          )}
        </main>
      </>
    );

  const { item, tag } = gift;
  const one = aisleOf(item.aisle).one;
  // paper only, even for gifts wrapped when there were ribbons
  const design: Design = { ...gift.design, tie: "none", paper: gift.design.paper as Design["paper"], stickers: gift.design.stickers as Design["stickers"], to: tag.to, from: tag.from };
  const open = phase === "open";
  const caption = open ? `And there's the ${one}.` : hint || "Tear the paper off.";

  return (
    <>
      <TopBar />
      {/* .unwrap lets the torn paper fly past the page's edges (see styles.css) */}
      <main className="unwrap">
        <Container size="3" px="4" py="6">
          <Flex direction="column" align="center" gap="4">
            <Flex className="unwrap__head" direction="column" align="center" gap="2">
              <Heading as="h1" size="8" align="center">
                {tag.to ? `${tag.to}, a gift for you` : "A gift for you"}
              </Heading>
              {tag.from && (
                <Text size="4" color="gray">
                  from {tag.from}
                </Text>
              )}
              <SoundToggle muted={muted} onChange={setMute} />
            </Flex>

            <Box asChild width="100%" height={{ initial: "62vh", sm: "min(68vh, 760px)" }} minHeight="380px">
              <section aria-label="Your gift">
                <ParcelView
                  item={item}
                  design={design}
                  mode="open"
                  label={open ? `${item.title} by ${item.creator}` : `A wrapped gift. Tear the paper off.`}
                  onPhase={(p) => {
                    setPhase(p);
                    setHint("");
                  }}
                  onHint={setHint}
                  onReady={(p) => (parcel.current = p)}
                  sound={!muted}
                />
              </section>
            </Box>

            <Flex className="unwrap__foot" direction="column" align="center" gap="3">
              <Text as="p" size="3" color="gray" aria-live="polite">
                {caption}
              </Text>
              {!open && phase === "tearing" && (
                <Button variant="soft" onClick={() => parcel.current?.autoTear()}>
                  Tear it for me
                </Button>
              )}
            </Flex>

            {open && (
              <Box asChild width="100%" maxWidth="760px" mt="4" className="unwrap__reveal">
                <section ref={reveal} aria-live="polite">
                  <Card size="4">
                    <Grid columns={{ initial: "1", sm: "auto 1fr" }} gap="6" align="start">
                      <Flex justify="center">
                        <Cover item={item} width="160px" />
                      </Flex>
                      <Box>
                        <Badge size="2">{tag.from ? `${tag.from} picked you a ${one}` : `A ${one}, for you`}</Badge>
                        <Heading as="h2" size="8" mt="3">
                          {item.title}
                        </Heading>
                        <Text as="p" size="3" color="gray" mt="2">
                          {item.creator}
                          {item.year ? ` · ${item.year}` : ""}
                        </Text>
                        {(tag.note || item.note) && (
                          <Box mt="5">
                            <Blockquote size="3">{tag.note || item.note}</Blockquote>
                            <Text as="p" size="1" color="gray" mt="2">
                              {tag.note ? (tag.from ? `From ${tag.from}` : "") : "From the shop"}
                            </Text>
                          </Box>
                        )}
                        <Box mt="6">
                          <Text as="p" size="3" weight="bold">
                            {tag.from ? `How well does ${tag.from} know you?` : "How well do they know you?"}
                          </Text>
                          <ReactionCards
                            value={verdict}
                            onPick={(pick) => {
                              const before = verdict;
                              setVerdict(pick);
                              sendVerdict(gift.id, pick).catch(() => setVerdict(before));
                            }}
                          />
                        </Box>
                        <WhereToGet item={item} />
                        <Flex align="center" gap="2" wrap="wrap" mt="6">
                          <Button asChild size="2">
                            <a href="/" onClick={onLink}>
                              Wrap one back
                            </a>
                          </Button>
                          <Button size="2" variant="soft" color="gray" onClick={() => parcel.current?.rewrap()}>
                            Wrap it up again
                          </Button>
                        </Flex>
                      </Box>
                    </Grid>
                  </Card>
                </section>
              </Box>
            )}
          </Flex>
        </Container>
      </main>
    </>
  );
}
