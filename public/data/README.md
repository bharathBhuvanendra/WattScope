# Building Data Genome 2 attribution

Source: https://github.com/buds-lab/building-data-genome-project-2

Miller, C., Kathirgamanathan, A., Picchetti, B. et al. The Building Data Genome Project 2, energy meter data from the ASHRAE Great Energy Predictor III competition. Scientific Data 7, 368 (2020). https://doi.org/10.1038/s41597-020-00712-x

The upstream repository supplies an Attribution-ShareAlike licence. Its original text is preserved in BDG2-LICENSE.txt. This notice applies to the imported data and monthly adaptations, not a claim of ownership by WattScope. Redistributed adaptations of these data retain the upstream Attribution-ShareAlike terms. No endorsement by the authors is implied.

Changes made by WattScope: select the first ten office/retail electricity columns; retain source identifiers; replace underscores with spaces for display; sum hourly kWh into monthly values for 2016–2017; round sums to two decimals. Missing, invalid, negative, or duplicate hours make the month unavailable rather than estimating it. Source zero values are retained as reported, without asserting that they reflect actual building operation. Source-local hourly labels are used as supplied, without timezone conversion or imputation.
