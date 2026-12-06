# ML Playground

A browser-based learning path with three interactive machine learning labs. Learners can train and compare models, inspect individual predictions, and save lesson progress in their browser.

| Lab | Topics |
| --- | --- |
| Iris | Classification, model comparisons, and held-out evaluation |
| Palmer Penguins | Missing-data imputation and changes in predictions |
| Bike Sharing | Linear regression, median baselines, and mean absolute error |

## Run locally

From the project root, run:

```sh
python -m http.server 8000 --directory dist
```

Open [http://localhost:8000](http://localhost:8000). The app uses HTML, CSS, and JavaScript, with no build step or runtime package dependencies. The `scripts/` directory contains optional dataset preparation scripts.

## Iris

Iris, R. A. Fisher (1936), [UCI Machine Learning Repository](https://doi.org/10.24432/C56C76), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The bundled rows are from scikit-learn's corrected Iris copy. `python scripts/prepare_data.py` regenerates the browser data and partitions with scikit-learn installed. The training, practice, and test sets contain 30, 10, and 10 rows per species, respectively.

Model fitting and scoring run locally in the browser. KNN uses Euclidean distance and uniform voting. The decision tree uses greedy Gini splits with a depth limit of three. Multinomial logistic regression minimizes mean cross-entropy with L2 weight regularization. KNN and logistic regression share a standardizer fitted only on training rows. The decision tree uses measurements in centimeters.

The test result is frozen after selection and stored in the learner's current browser. The test rows are shipped with the static application, so this is an instructional holdout rather than a secure assessment.

## Palmer Penguins

The second lesson compares predictions for the same 86 practice penguins with original or median-filled bill lengths. KNN, its standardizer, and the median use the same 256 complete training rows. Two source rows lack all four measurements and remain available in the dataset table. The mask uses a fixed, independently shuffled practice order. Increases in the number of hidden values retain the previous hidden cases.

Data: Allison Horst, Alison Hill, and Kristen Gorman, [Palmer Penguins](https://allisonhorst.github.io/palmerpenguins/), CC0. Regenerate the browser module with `python scripts/prepare_penguins.py penguins.csv` using the [pinned upstream CSV](https://raw.githubusercontent.com/allisonhorst/palmerpenguins/8957207b78d6ccd1b4654a9dd9c9041b657478ab/inst/extdata/penguins.csv).

## Bike Sharing

The regression lesson uses the 731 daily records from the [UCI Bike Sharing dataset](https://doi.org/10.24432/C5W894) by Hadi Fanaee-T, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Regenerate the browser module with `python scripts/prepare_bikes.py bike-sharing.zip` using the [verified UCI archive](https://archive.ics.uci.edu/static/public/275/bike+sharing+dataset.zip). The bundled data retains the date, normalized temperature, working-day indicator, and total rentals.

Both methods fit on 2011 and evaluate on all 366 days of 2012. The baseline is the training median. Ordinary least squares uses normalized temperature and working-day status. Linear predictions are rounded to whole rentals for display and scoring. Date filtering changes the view of the predictions, while the reported MAE always covers the full 2012 evaluation year.
