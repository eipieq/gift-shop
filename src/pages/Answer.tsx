import { useEffect, useState } from "react";
import { Container, Flex, Heading, Section, Text } from "@radix-ui/themes";
import TopBar from "../components/TopBar.tsx";
import { Cover } from "../components/Shelf.tsx";
import { getGift } from "../api.ts";
import { answerFor } from "../verdicts.ts";
import type { Gift } from "../types.ts";

// The sender's side: did they open it, and how well did you know them?
export default function Answer({ id }: { id: string }) {
  const [gift, setGift] = useState<Gift | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    const load = () => getGift(id).then((g) => live && setGift(g), (e) => live && setError(e.message));
    load();
    const t = setInterval(load, 15000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [id]);

  const who = gift?.tag.to || "They";
  const answer = gift?.verdict ? answerFor(gift.verdict.pick) : null;
  const status = !gift
    ? error || "…"
    : answer
      ? `${who} says: ${answer.label}`
      : gift.openedAt
        ? `${who} opened it, no answer yet`
        : "Not opened yet";

  return (
    <>
      <TopBar />
      <main>
        <Section size="3">
          <Container size="1" px="5">
            <Flex direction="column" align="center" gap="4">
              {gift && <Cover item={gift.item} width="200px" />}
              <Heading as="h1" size="8" align="center" aria-live="polite">
                <Flex as="span" align="center" justify="center" gap="3">
                  {answer && <answer.Icon size={30} aria-hidden="true" />} {status}
                </Flex>
              </Heading>
              {gift && (
                <Text as="p" size="3" color="gray">
                  {gift.item.title}
                </Text>
              )}
            </Flex>
          </Container>
        </Section>
      </main>
    </>
  );
}
