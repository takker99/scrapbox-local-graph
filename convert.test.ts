import { assertEquals } from "@std/assert";
import { convert } from "./convert.ts";

Deno.test("ページと1-hop・2-hopの関連ページからリンク構造を作る", () => {
  const linkData = convert(
    {
      title: "Root",
      links: ["Child", "Shared"],
    },
    [
      {
        title: "Child",
        titleLc: "child",
        linksLc: ["grandchild", "root"],
      },
    ],
    [
      {
        title: "Grandchild",
        titleLc: "grandchild",
        linksLc: ["shared"],
      },
    ],
  );

  assertEquals(linkData.outgoing.get("root"), ["child", "shared"]);
  assertEquals(linkData.outgoing.get("child"), ["grandchild", "root"]);
  assertEquals(linkData.outgoing.get("grandchild"), ["shared"]);
  assertEquals([...linkData.incoming.get("shared")!].sort(), [
    "grandchild",
    "root",
  ]);
  assertEquals(linkData.toTitle.get("root"), "Root");
  assertEquals(linkData.toTitle.get("child"), "Child");
  assertEquals(linkData.toTitle.get("grandchild"), "Grandchild");
});
