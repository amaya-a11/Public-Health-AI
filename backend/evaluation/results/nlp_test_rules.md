# NLP evaluation (NER + intent): nlp_test_set

- Intent method: rules only
- Questions: 50
- Intent accuracy: **96%** (48/50)
- Entity micro precision / recall / F1: **100% / 100% / 100%**

## Intent accuracy per intent

| Intent | Correct | Accuracy |
|---|---|---|
| DIAGNOSIS | 5/5 | 100% |
| DISEASE_INFORMATION | 3/5 | 60% |
| EPIDEMIOLOGY | 5/5 | 100% |
| PERSONAL_MEDICAL_ADVICE | 4/4 | 100% |
| PREVENTION | 6/6 | 100% |
| RISK_COMMUNICATION | 5/5 | 100% |
| SYMPTOMS | 4/4 | 100% |
| TRANSMISSION | 5/5 | 100% |
| TREATMENT | 6/6 | 100% |
| VACCINATION | 3/3 | 100% |
| WARNING_SIGNS | 2/2 | 100% |

## Entities per label

| Label | Precision | Recall | F1 | Support |
|---|---|---|---|---|
| AGE | 100% | 100% | 100% | 1 |
| DATE | 100% | 100% | 100% | 2 |
| DISEASE | 100% | 100% | 100% | 35 |
| DRUG | 100% | 100% | 100% | 7 |
| LOCATION | 100% | 100% | 100% | 3 |
| PATHOGEN | 100% | 100% | 100% | 4 |
| POPULATION | 100% | 100% | 100% | 6 |
| PREVENTION_MEASURE | 100% | 100% | 100% | 3 |
| SYMPTOM | 100% | 100% | 100% | 5 |
| TEST | 100% | 100% | 100% | 3 |
| VACCINE | 100% | 100% | 100% | 6 |
| VECTOR | 100% | 100% | 100% | 4 |

## Mistakes

- INTENT  'Is the Aedes aegypti mosquito active during the day?': expected DISEASE_INFORMATION, got TRANSMISSION (cues: ['VECTOR entity'])
- INTENT  'Why do children get severe dengue more often in high-transmission areas?': expected DISEASE_INFORMATION, got TRANSMISSION (cues: ['transmission'])