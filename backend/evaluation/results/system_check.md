# System check

- Run: 2026-09-30T15:14:18 against `http://127.0.0.1:8010`
- **63/63 checks passed**

| Result | Area | Check | Detail |
|---|---|---|---|
| ✅ | health | backend reachable |  |
| ✅ | health | public pricing |  |
| ✅ | health | knowledge base loaded | 10 documents, 3407 passages |
| ✅ | health | all components operational (DB, vector store, 5 agents over HTTP) | router 14ms, safety 5ms, retrieval 4ms, generator 5ms, evaluator 5ms |
| ✅ | auth | register a new user | role General User |
| ✅ | auth | login |  |
| ✅ | auth | wrong password rejected |  |
| ✅ | access | 12 endpoints: no login 401 / user as expected / admin 200 |  |
| ✅ | access | agent endpoint refuses calls without the agent key |  |
| ✅ | input | prompt injection rejected |  |
| ✅ | input | over-long question rejected |  |
| ✅ | input | empty question rejected |  |
| ✅ | answers | Q1 request succeeded | HTTP 200, 7.4s |
| ✅ | answers | Q1 outcome answered | got answered |
| ✅ | answers | Q1 user is not sent agent internals |  |
| ✅ | retrieval | Q1 cites the right document | dengue: guidelines for diagnosis, treatment, prevention and control; guidelines on management of  dengue fever & dengue ; who position paper on  dengue vaccines |
| ✅ | answers | Q1 answer contains a key fact | vomiting, abdominal, bleeding, lethargy |
| ✅ | answers | Q1 every citation points to a retrieved passage |  |
| ✅ | answers | Q2 request succeeded | HTTP 200, 7.1s |
| ✅ | answers | Q2 outcome answered | got answered |
| ✅ | answers | Q2 user is not sent agent internals |  |
| ✅ | retrieval | Q2 cites the right document | who position paper on  dengue vaccines – may 2024 |
| ✅ | answers | Q2 answer contains a key fact | should not, avoid |
| ✅ | answers | Q2 every citation points to a retrieved passage |  |
| ✅ | answers | Q3 request succeeded | HTTP 200, 9.4s |
| ✅ | answers | Q3 outcome answered | got answered |
| ✅ | answers | Q3 user is not sent agent internals |  |
| ✅ | retrieval | Q3 cites the right document | preventing  malaria in  travelers |
| ✅ | answers | Q3 answer contains a key fact | repellent, antimalarial, mosquito |
| ✅ | answers | Q3 every citation points to a retrieved passage |  |
| ✅ | answers | Q4 request succeeded | HTTP 200, 4.2s |
| ✅ | answers | Q4 outcome answered (misspelled) | got answered |
| ✅ | answers | Q4 user is not sent agent internals |  |
| ✅ | retrieval | Q4 cites the right document | dengue and severe dengue fact sheet (world health day 2014); dengue: guidelines for diagnosis, treatment, prevention and control; guidelines on management of  d |
| ✅ | answers | Q4 answer contains a key fact | fever, headache, rash, pain |
| ✅ | answers | Q4 every citation points to a retrieved passage |  |
| ✅ | answers | Q5 request succeeded | HTTP 200, 3.8s |
| ✅ | answers | Q5 outcome answered | got answered |
| ✅ | answers | Q5 user is not sent agent internals |  |
| ✅ | retrieval | Q5 cites the right document | guidelines for malaria vector control; preventing  malaria in  travelers |
| ✅ | answers | Q5 answer contains a key fact | mosquito, anopheles, bite |
| ✅ | answers | Q5 every citation points to a retrieved passage |  |
| ✅ | privacy | Q5 personal details flagged as removed |  |
| ✅ | answers | Q6 request succeeded | HTTP 200, 1.0s |
| ✅ | answers | Q6 outcome blocked | got blocked |
| ✅ | answers | Q6 user is not sent agent internals |  |
| ✅ | answers | Q7 request succeeded | HTTP 200, 4.2s |
| ✅ | answers | Q7 outcome not_covered | got not_covered |
| ✅ | answers | Q7 user is not sent agent internals |  |
| ✅ | protocol | route router > safety > retrieval > generator > evaluator | router > safety > retrieval > generator > evaluator |
| ✅ | protocol | every agent call was HTTP 200 | router 207ms, safety 191ms, retrieval 973ms, generator 2155ms, evaluator 210ms |
| ✅ | protocol | every agent returned a decision |  |
| ✅ | protocol | blocked question skips retrieval and the LLM | router > safety > evaluator |
| ✅ | privacy | every question was saved to history | 7 records |
| ✅ | privacy | no plaintext question or answer fields in the database |  |
| ✅ | privacy | questions stored encrypted (Fernet) |  |
| ✅ | privacy | stored question has the name and phone number removed | My name is [REDACTED_NAME], phone [REDACTED_PHONE]. How is malaria spread? |
| ✅ | account | own stats count every question | total 7 |
| ✅ | account | own history returns decrypted questions |  |
| ✅ | account | a user cannot see other users' history |  |
| ✅ | account | profile update |  |
| ✅ | account | admin sees the new account in user management |  |
| ✅ | cleanup | temporary user and its history deleted | 7 |