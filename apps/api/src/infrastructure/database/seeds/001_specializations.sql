BEGIN;

INSERT INTO specializations (name, slug, description)
VALUES
  ('General Medicine', 'general-medicine', 'Primary care and common health concerns.'),
  ('Pediatrics', 'pediatrics', 'Healthcare for infants, children, and adolescents.'),
  ('Dermatology', 'dermatology', 'Skin, hair, and nail concerns.'),
  ('Cardiology', 'cardiology', 'Heart and blood vessel concerns.'),
  ('Psychiatry', 'psychiatry', 'Mental health consultation and medication support.'),
  ('Obstetrics and Gynecology', 'ob-gyn', 'Women''s health, pregnancy, and reproductive care.'),
  ('Endocrinology', 'endocrinology', 'Hormonal and metabolic concerns.'),
  ('Pulmonology', 'pulmonology', 'Respiratory and lung concerns.')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO symptoms (name, slug)
VALUES
  ('Fever', 'fever'),
  ('Cough', 'cough'),
  ('Chest pain', 'chest-pain'),
  ('Skin rash', 'skin-rash'),
  ('Anxiety', 'anxiety'),
  ('Pregnancy concern', 'pregnancy-concern'),
  ('High blood sugar', 'high-blood-sugar')
ON CONFLICT (slug) DO NOTHING;

WITH symptom_links AS (
  SELECT s.id AS symptom_id, sp.id AS specialization_id, x.weight
  FROM (
    VALUES
      ('fever', 'general-medicine', 0.900),
      ('fever', 'pediatrics', 0.700),
      ('cough', 'general-medicine', 0.800),
      ('cough', 'pulmonology', 0.900),
      ('chest-pain', 'cardiology', 0.950),
      ('skin-rash', 'dermatology', 0.950),
      ('anxiety', 'psychiatry', 0.900),
      ('pregnancy-concern', 'ob-gyn', 0.950),
      ('high-blood-sugar', 'endocrinology', 0.950)
  ) AS x(symptom_slug, specialization_slug, weight)
  JOIN symptoms s ON s.slug = x.symptom_slug
  JOIN specializations sp ON sp.slug = x.specialization_slug
)
INSERT INTO symptom_specializations (symptom_id, specialization_id, weight)
SELECT symptom_id, specialization_id, weight
FROM symptom_links
ON CONFLICT (symptom_id, specialization_id) DO UPDATE
SET weight = EXCLUDED.weight;

COMMIT;
