# JEE Advanced 2023 Paper 1 seed

- `maths.py`, `physics.py`, `chemistry.py`: the 51 questions transcribed from the official paper
  (jeeadv.ac.in/past_qps/2023_1_English.pdf) into Markdown + LaTeX, with the final answer key and short solution notes.
- `crops.py`: where each figure sits in the paper (page and box); figures are in `public/questions/jee-adv-2023-p1/`.
- `build_seed.py`: writes `src/data/papers/jee-advanced-2023-paper-1.json`, which Admin → Import loads.

```bash
python3 scripts/paper-seed/build_seed.py
```
