# 0012. Product cut-outs run locally on the original ISNet model

- **Status:** Accepted, pending a check on real product photos (see Consequences)
- **Date:** 2026-12-22

## Context

Product photos are cut out and composited onto a generated background (ADR 0003), so every product photo needs its background removed. There is no budget for a paid API, and the VPS has no GPU. Licences matter: AGPL code or models could oblige us to release the whole app under AGPL.

Spikes on a server without a GPU (6 cores, 11 GB RAM), one 1080×1080 photo of a mug:

| Option                                                             | Result                              | Licence        |
| ------------------------------------------------------------------ | ----------------------------------- | -------------- |
| `@imgly/background-removal-node`                                   | Clean, 6 to 7 s                     | AGPL-3.0       |
| BiRefNet lite, through `@huggingface/transformers`                 | About 6 GB RAM, unfinished in 6 min | MIT            |
| ISNet from `onnx-community`, through `@huggingface/transformers`   | Clean, about 2 s                    | AGPL-3.0       |
| **Original ISNet (`isnet-general-use.onnx`) + `onnxruntime-node`** | Clean, about 2 s, 1.6 GB RAM        | **Apache-2.0** |

## Decision

- The worker cuts out product photos with the original ISNet model from [`xuebinqin/DIS`](https://github.com/xuebinqin/DIS), in the ONNX export that `rembg` publishes, run by `onnxruntime-node`. `sharp` does the resizing and applies the mask.
- Each photo is cut out once, after upload, and the result is stored under `media.cutout_key`.
- The model file (about 170 MB) goes into the worker image at build time, with a checksum. It is not committed.

## Consequences

- Cut-outs are free and private, and need no network.
- We own about 50 lines of pre- and post-processing.
- The worker needs roughly 1.6 GB of RAM while the model is loaded, so cut-outs run one at a time.
- **Measured on 2026-12-25**, in the worker image: about 4 s per photo and under 1 GB. The model is loaded for each photo without the memory arena of the runtime, and released after it, so an idle worker needs none of that. The code around it is about 200 lines, because it also removes small pieces of other things on the table.
- **Checked on 2026-12-24** with four real phone photos: two drinks in clear glasses came out clean. Two see-through bags of food held in a hand did not: parts of the hand stayed or left holes. Such a photo is shown whole, in a frame.
- **Changed on 2026-12-26:** such a photo is now rejected after the upload, by the **Photo check** (`docs/product-brief.md` 5.7), so nothing is shown in a frame. It was the hands that spoiled the cut-outs: three snacks in clear plastic without a hand came out clean, and so did food on plates and in bowls, also from above. Of the list below, only a labelled package is left.
- **Still to check:** food on a plate, a labelled package, and a photo from straight above. If the results are poor, a new ADR replaces this one.

## Alternatives considered

- The other three rows of the table: two are AGPL, and one needs too much memory and time without a GPU.
- **RMBG-1.4**: not under a standard open-source licence.
- **A hosted API**: a cost per image, and another external service that can fail during the demo.
