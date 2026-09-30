# NLP evaluation (NER + intent): nlp_holdout_set

- Intent method: hybrid: rules + embedding fallback (decided by: {'embedding-knn': 20, 'rules': 10})
- Questions: 30
- Intent accuracy: **80%** (24/30)
- Entity micro precision / recall / F1: **100% / 98% / 99%**

## Intent accuracy per intent

| Intent | Correct | Accuracy |
|---|---|---|
| DIAGNOSIS | 2/2 | 100% |
| DISEASE_INFORMATION | 1/4 | 25% |
| EPIDEMIOLOGY | 2/3 | 67% |
| PERSONAL_MEDICAL_ADVICE | 2/2 | 100% |
| PREVENTION | 5/5 | 100% |
| RISK_COMMUNICATION | 2/2 | 100% |
| SYMPTOMS | 2/3 | 67% |
| TRANSMISSION | 2/2 | 100% |
| TREATMENT | 3/4 | 75% |
| VACCINATION | 2/2 | 100% |
| WARNING_SIGNS | 1/1 | 100% |

## Entities per label

| Label | Precision | Recall | F1 | Support |
|---|---|---|---|---|
| DISEASE | 100% | 96% | 98% | 25 |
| DRUG | 100% | 100% | 100% | 3 |
| LOCATION | 100% | 100% | 100% | 1 |
| POPULATION | 100% | 100% | 100% | 8 |
| PREVENTION_MEASURE | 100% | 100% | 100% | 2 |
| SYMPTOM | 100% | 100% | 100% | 4 |
| TEST | 100% | 100% | 100% | 2 |
| VACCINE | 100% | 100% | 100% | 2 |
| VECTOR | 100% | 100% | 100% | 3 |

## Mistakes

- INTENT  'How does chikungunya differ from dengue?': expected DISEASE_INFORMATION, got SYMPTOMS (cues: embedding-knn)
- INTENT  'How long does the fever last in dengue?': expected SYMPTOMS, got TREATMENT (cues: embedding-knn)
- INTENT  'Why is dengue increasing in cities?': expected EPIDEMIOLOGY, got PREVENTION (cues: embedding-knn)
- INTENT  'What is the Anopheles mosquito?': expected DISEASE_INFORMATION, got TRANSMISSION (cues: embedding-knn)
- INTENT  'What do the WHO guidelines say about fluids for dengue shock?': expected TREATMENT, got SYMPTOMS (cues: embedding-knn)
- ENTITY  'what are the stages of dengu illness': DISEASE expected ['dengue'], got []
- INTENT  'What is plasma leakage in dengue?': expected DISEASE_INFORMATION, got SYMPTOMS (cues: embedding-knn)