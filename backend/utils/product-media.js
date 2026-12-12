// picks pictures from product.media, where images are grouped by the value of the product's first option

// the picture shown on product cards: a general image first, else the first one
const coverImage = (media = []) =>
  (media.find((group) => group.optionValue === null) || media[0])?.images[0]?.url ?? null;

// the picture of one variant: its first-option group (e.g. the "Red" photos), else the cover
const variantImage = (product, optionValues = []) => {
  const firstOption = product.options?.[0]?.name;
  const value = optionValues.find((option) => option.name === firstOption)?.value;
  const group = value && product.media?.find((g) => g.optionValue === value && g.images.length);
  return group ? group.images[0].url : coverImage(product.media);
};

// fields of a product card, and the card itself (no description, specs or full media)
const PUBLIC_CARD_FIELDS = "name slug brand priceRange inStock rating media createdAt";
const toCard = ({ media, ...product }) => ({ ...product, image: coverImage(media) });

// all images of a product, every option group together
const imageCount = (media = []) => media.reduce((count, group) => count + group.images.length, 0);

module.exports = { coverImage, variantImage, imageCount, toCard, PUBLIC_CARD_FIELDS };
