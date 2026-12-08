import { useEffect, useState } from "react";
import { AspectRatio, Box, Flex, Grid, Link, Skeleton, Text } from "@radix-ui/themes";
import { ratioOf } from "./Shelf.tsx";
import { aisleOf, art, type Item } from "../catalogue.ts";
import { onLink } from "../router.ts";

type Thing = Pick<Item, "id" | "aisle" | "title" | "creator" | "art" | "aspect">;

// every cover stands the same height, so a square record sleeve sits level with the books and films
const HEIGHT = 176;
const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";

function useReducedMotion() {
  const [reduce, setReduce] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const q = matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduce(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return reduce;
}

// Three covers fanned like a pile on the counter, with their names beside it.
// Pointing at the pile spreads it; pointing at or focusing a name lifts that cover to the top.
export default function CoverStack({ items }: { items?: Thing[] }) {
  const [active, setActive] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const still = useReducedMotion();
  const spread = open || active !== null;

  return (
    <Grid columns={{ initial: "1", md: "minmax(0, 3fr) minmax(0, 2fr)" }} gap="5" align="center" onPointerLeave={() => (setOpen(false), setActive(null))}>
      <Box position="relative" height="236px" aria-hidden="true" onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}>
        {items
          ? items.map((item, i) => {
              const d = i - (items.length - 1) / 2;
              const lifted = active === i;
              const x = d * (spread ? 54 : 34);
              const turn = d * (lifted ? 3 : spread ? 10 : 6);
              return (
                <Box
                  key={item.id}
                  asChild
                  position="absolute"
                  bottom="16px"
                  left="50%"
                  width={`${Math.round(HEIGHT * ratioOf(item))}px`}
                  height={`${HEIGHT}px`}
                  style={{
                    zIndex: lifted ? 9 : d === 0 ? 2 : 1,
                    transform: `translateX(calc(-50% + ${x}px)) translateY(${lifted ? -14 : 0}px) rotate(${turn}deg)`,
                    transformOrigin: "50% 100%",
                    transition: still ? "none" : `transform 320ms ${EASE}`,
                    borderRadius: "var(--radius-2)",
                    overflow: "hidden",
                    boxShadow: "var(--shadow-4)",
                  }}
                >
                  <a href={`/item/${item.id}`} onClick={onLink} tabIndex={-1} onPointerEnter={(e) => e.pointerType === "mouse" && setActive(i)}>
                    <img src={art(item, 400)} alt="" decoding="async" style={{ display: "block", objectFit: "cover", width: "100%", height: "100%" }} />
                  </a>
                </Box>
              );
            })
          : (
              <Box position="absolute" bottom="16px" left="50%" width={`${Math.round(HEIGHT * 2 / 3)}px`} style={{ transform: "translateX(-50%)" }}>
                <Skeleton>
                  <AspectRatio ratio={2 / 3} />
                </Skeleton>
              </Box>
            )}
      </Box>

      <Flex asChild direction="column" gap="4" m="0" p="0">
        <ol aria-busy={!items} style={{ listStyle: "none" }}>
          {items
            ? items.map((item, i) => (
                <li key={item.id}>
                  <Link asChild underline="none">
                    <Flex asChild direction="column" minWidth="0">
                      <a
                        href={`/item/${item.id}`}
                        onClick={onLink}
                        onPointerEnter={(e) => e.pointerType === "mouse" && setActive(i)}
                        onFocus={() => setActive(i)}
                        onBlur={() => setActive(null)}
                      >
                        <Text size="1" color="gray">
                          {aisleOf(item.aisle).name.slice(0, -1)}
                        </Text>
                        <Text size="2" weight="medium" color="gray" highContrast wrap="pretty">
                          {item.title}
                        </Text>
                        <Text size="1" color="gray" truncate>
                          {item.creator}
                        </Text>
                      </a>
                    </Flex>
                  </Link>
                </li>
              ))
            : Array.from({ length: 3 }, (_, i) => (
                <li key={i}>
                  <Text size="2">
                    <Skeleton>A trending title here</Skeleton>
                  </Text>
                </li>
              ))}
        </ol>
      </Flex>
    </Grid>
  );
}
