import assert from "node:assert/strict";
import test from "node:test";
import { imageDeliveryUrl } from "../src/shared/utils/imageDelivery.ts";

test("Cloudinary originals request automatic format/quality and a bounded width", () => {
  assert.equal(imageDeliveryUrl("https://res.cloudinary.com/demo/image/upload/v123/folder/photo.jpg", 960),
    "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_960/v123/folder/photo.jpg");
  assert.match(imageDeliveryUrl("https://res.cloudinary.com/demo/image/upload/v1/photo.jpg", 9000), /w_2560/);
});

test("signed, transformed and unrelated URLs are preserved", () => {
  for (const url of [
    "https://res.cloudinary.com/demo/image/upload/s--signature--/v1/photo.jpg",
    "https://res.cloudinary.com/demo/image/upload/c_fill,w_100/v1/photo.jpg",
    "https://res.cloudinary.com/demo/image/upload/t_avatar/photo.jpg",
    "https://res.cloudinary.com/demo/image/upload/v1/photo.jpg?__cld_token__=signed",
    "https://res.cloudinary.com/demo/video/upload/v1/video.mp4",
    "https://res.cloudinary.com/demo/image/upload/v1/logo.svg",
    "https://images.unsplash.com/photo-123",
    "/images/outing-default.svg", "", "not a URL",
  ]) assert.equal(imageDeliveryUrl(url, 960), url);
});

test("invalid target sizes never produce invalid delivery URLs", () => {
  const url = "https://res.cloudinary.com/demo/image/upload/v1/photo.jpg";
  for (const width of [NaN, Infinity, 0, -1]) assert.equal(imageDeliveryUrl(url, width), url);
});
