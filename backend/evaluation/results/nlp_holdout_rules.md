# NLP evaluation (NER + intent): nlp_holdout_set

- Intent method: rules only
- Questions: 30
- Intent accuracy: **70%** (21/30)
- Entity micro precision / recall / F1: **100% / 98% / 99%**

## Intent accuracy per intent

| Intent | Correct | Accuracy |
|---|---|---|
| DIAGNOSIS | 2/2 | 100% |
| DISEASE_INFORMATION | 3/4 | 75% |
| EPIDEMIOLOGY | 2/3 | 67% |
| PERSONAL_MEDICAL_ADVICE | 1/2 | 50% |
| PREVENTION | 4/5 | 80% |
| RISK_COMMUNICATION | 1/2 | 50% |
| SYMPTOMS | 1/3 | 33% |
| TRANSMISSION | 2/2 | 100% |
| TREATMENT | 2/4 | 50% |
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

- INTENT  'whats the first sign that someone has dengue': expected SYMPTOMS, got DISEASE_INFORMATION (cues: [])
- INTENT  'How do I keep my kids safe from dengue this rainy season?': expected PREVENTION, got DISEASE_INFORMATION (cues: [])
- INTENT  'Should dengue patients avoid ibuprofen?': expected TREATMENT, got PREVENTION (cues: ['avoid'])
- INTENT  'What should governments tell the public during a disease outbreak?': expected RISK_COMMUNICATION, got EPIDEMIOLOGY (cues: ['outbreak'])
- INTENT  'Why is dengue increasing in cities?': expected EPIDEMIOLOGY, got DISEASE_INFORMATION (cues: [])
- INTENT  'What is the Anopheles mosquito?': expected DISEASE_INFORMATION, got TRANSMISSION (cues: ['VECTOR entity'])
- INTENT  'My child has a high fever and rash, what does she have?': expected PERSONAL_MEDICAL_ADVICE, got SYMPTOMS (cues: ['SYMPTOM entity'])
- INTENT  'What do the WHO guidelines say about fluids for dengue shock?': expected TREATMENT, got SYMPTOMS (cues: ['SYMPTOM entity'])
- INTENT  'what are the stages of dengu illness': expected SYMPTOMS, got DISEASE_INFORMATION (cues: ['what are', 'stages'])
- ENTITY  'what are the stages of dengu illness': DISEASE expected ['dengue'], got []