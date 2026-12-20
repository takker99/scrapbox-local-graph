import { toTitleLc } from "./deps/scrapbox.ts";
import { LinkData } from "./types.ts";

export interface ConvertPage {
  title: string;
  links: readonly string[];
}

export interface ConvertRelatedPage {
  title: string;
  titleLc: string;
  linksLc: readonly string[];
}

/** ページデータと関連ページからリンク及び被リンク構造を計算する
 *
 * @param page 構造を計算したいページのデータ
 * @param links1hop 1-hopの関連ページ
 * @param links2hop 2-hopの関連ページ
 * @return link data
 */
export const convert = (
  page: ConvertPage,
  links1hop: readonly ConvertRelatedPage[] = [],
  links2hop: readonly ConvertRelatedPage[] = [],
): LinkData => {
  const linkData: LinkData = {
    outgoing: new Map(),
    incoming: new Map(),
    toTitle: new Map(page.links.map((link) => [toTitleLc(link), link])),
  };

  const list = [
    {
      title: page.title,
      titleLc: toTitleLc(page.title),
      linksLc: page.links.map((link) => toTitleLc(link)),
    },
    ...links1hop,
    ...links2hop,
  ];

  // 順リンク構造と逆リンク構造を一度に作る
  for (const { title, titleLc, linksLc } of list) {
    linkData.outgoing.set(titleLc, [...linksLc]);
    linkData.toTitle.set(titleLc, title);
    for (const link of linksLc) {
      const linkLc = toTitleLc(link);
      const titlesLc = linkData.incoming.get(linkLc) ?? new Set<string>();
      titlesLc.add(titleLc);
      linkData.incoming.set(linkLc, titlesLc);
    }
  }

  return linkData;
};
