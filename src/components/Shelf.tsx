import type { CSSProperties } from "react";
import { AspectRatio, Badge, Box, Card, Flex, Grid, Heading, Inset, Link, Skeleton, Text } from "@radix-ui/themes";
import { art, itemsOn, type Item, type Shelf as ShelfT } from "../catalogue.ts";
import { onLink } from "../router.ts";
import type { Aisle, GiftItem } from "../types.ts";

type Thing = Pick<Item, "id" | "aisle" | "title" | "creator" | "art" | "aspect"> & { note?: string; year?: number };

const COVER_IMG: CSSProperties = { display: "block", objectFit: "cover", width: "100%", height: "100%" };

// Records are square sleeves; books and films are portrait.
export const ratioOf = (item: Pick<Item, "aisle" | "aspect">) =>
  item.aisle === "music" ? 1 : item.aisle === "films" ? 2 / 3 : Math.max(0.55, Math.min(1.45, item.aspect || 2 / 3));
const rowRatio = (aisle: Aisle) => (aisle === "music" ? 1 : 2 / 3);

// The cover on its own, for a page that shows one thing.
export function Cover({ item, width = "100%" }: { item: Thing; width?: string }) {
  return (
    <Box width={width} maxWidth="100%">
      <Card>
        <Inset clip="padding-box">
          <AspectRatio ratio={ratioOf(item)}>
            <img src={art(item, 900)} alt="" decoding="async" style={COVER_IMG} />
          </AspectRatio>
        </Inset>
      </Card>
    </Box>
  );
}

// A cover with its title and who made it, linking to the item (or running onClick). No frame: the cover is the object,
// with its own corners and shadow, and the words sit under it. A ghost card gives it the hover wash and focus ring.
function ItemCard({ item, rank, showNote = false, onClick }: { item: Thing; rank?: number; showNote?: boolean; onClick?: () => void }) {
  const body = (
    <Flex direction="column" gap="1">
      <Box mb="2" style={{ borderRadius: "var(--radius-2)", overflow: "hidden", boxShadow: "var(--shadow-3)" }}>
        <AspectRatio ratio={rowRatio(item.aisle)}>
          <img src={art(item, 400)} alt="" loading="lazy" decoding="async" style={COVER_IMG} />
        </AspectRatio>
      </Box>
      {rank && (
        <Box>
          <Badge size="1" color="red" variant="soft">
            {rank}
          </Badge>
        </Box>
      )}
      <Text size="2" weight="medium" truncate>
        {item.title}
      </Text>
      <Text size="1" color="gray" truncate>
        {item.creator}
        {item.year ? ` · ${item.year}` : ""}
      </Text>
      {showNote && item.note && (
        <Text size="1" color="gray" highContrast mt="1" wrap="pretty">
          {item.note}
        </Text>
      )}
    </Flex>
  );
  return (
    <Card asChild size="1" variant="ghost">
      {onClick ? (
        <button type="button" onClick={onClick}>
          {body}
        </button>
      ) : (
        <a href={`/item/${item.id}`} onClick={onLink}>
          {body}
        </a>
      )}
    </Card>
  );
}

// A cover with its title, for use inside a card: no card of its own, since cards never nest.
export function CoverLink({ item }: { item: Thing }) {
  return (
    <Link asChild underline="none">
      <Flex asChild direction="column" gap="1" minWidth="0">
        <a href={`/item/${item.id}`} onClick={onLink}>
          <AspectRatio ratio={ratioOf(item)}>
            <img src={art(item, 400)} alt="" loading="lazy" decoding="async" style={{ ...COVER_IMG, borderRadius: "var(--radius-2)" }} />
          </AspectRatio>
          <Text size="2" weight="medium" color="gray" highContrast truncate>
            {item.title}
          </Text>
          <Text size="1" color="gray" truncate>
            {item.creator}
          </Text>
        </a>
      </Flex>
    </Link>
  );
}

// A row of cards that scrolls sideways; skeletons while it loads.
export function ItemRow({ items, ranked = false, showNote = false, onPick }: { items?: Thing[]; ranked?: boolean; showNote?: boolean; onPick?: (item: Thing) => void }) {
  const width = showNote ? "200px" : "160px";
  return (
    // scrolls sideways by trackpad, touch or Tab, with no bar under it; the padding keeps the covers' shadows unclipped
    <Flex gap="4" py="3" px="3" mx="-3" align="start" aria-busy={!items} style={{ overflowX: "auto", scrollbarWidth: "none", overscrollBehaviorX: "contain" }}>
        {items
          ? items.map((item, i) => (
              // a one-cell grid, so the card (a link or a button) fills the slot's width
              <Grid key={item.id} width={width} flexShrink="0">
                <ItemCard item={item} rank={ranked ? i + 1 : undefined} showNote={showNote} onClick={onPick && (() => onPick(item))} />
              </Grid>
            ))
          : Array.from({ length: 7 }, (_, i) => (
              <Box key={i} width={width} flexShrink="0">
                <Skeleton>
                  <Card>
                    <AspectRatio ratio={2 / 3} />
                  </Card>
                </Skeleton>
              </Box>
            ))}
    </Flex>
  );
}

// A shelf: its name, what it's for, and the row.
export default function Shelf({ shelf, items, label }: { shelf?: ShelfT; items?: (Item | GiftItem)[]; label?: { title: string; blurb: string } }) {
  const list = (items ?? (shelf ? itemsOn(shelf) : [])) as Thing[];
  const title = label?.title ?? shelf?.title ?? "";
  const blurb = label?.blurb ?? shelf?.blurb ?? "";
  return (
    <Box asChild mt="8">
      <section aria-label={title}>
        <Heading as="h2" size="6">
          {title}
        </Heading>
        <Text as="p" size="2" color="gray" mt="1" mb="4">
          {blurb}
        </Text>
        <ItemRow items={list} showNote />
      </section>
    </Box>
  );
}
