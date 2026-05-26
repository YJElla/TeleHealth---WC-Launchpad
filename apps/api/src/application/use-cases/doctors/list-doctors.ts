import { pool } from '../../../infrastructure/database/pool.js';

type ListDoctorsFilters = {
  specializationSlug?: string;
  specializationId?: string;
  q?: string;
};

export async function listDoctors(filters: ListDoctorsFilters) {
  const result = await pool.query(
    `
      SELECT
        dp.id::text,
        dp.display_name,
        dp.bio,
        dp.profile_photo_url,
        dp.years_experience,
        dp.consultation_fee_cents,
        dp.timezone,
        COALESCE(
          json_agg(
            json_build_object('id', s.id::text, 'name', s.name, 'slug', s.slug)
            ORDER BY s.name
          ) FILTER (WHERE s.id IS NOT NULL),
          '[]'::json
        ) AS specializations
      FROM doctor_profiles dp
      JOIN users u ON u.id = dp.user_id
      LEFT JOIN doctor_specializations ds ON ds.doctor_id = dp.id
      LEFT JOIN specializations s ON s.id = ds.specialization_id
      WHERE u.status = 'active'
        AND u.deleted_at IS NULL
        AND dp.is_accepting_patients = true
        AND ($1::text IS NULL OR EXISTS (
          SELECT 1
          FROM doctor_specializations ds_filter
          JOIN specializations s_filter ON s_filter.id = ds_filter.specialization_id
          WHERE ds_filter.doctor_id = dp.id AND s_filter.slug = $1
        ))
        AND ($2::uuid IS NULL OR EXISTS (
          SELECT 1
          FROM doctor_specializations ds_filter
          WHERE ds_filter.doctor_id = dp.id AND ds_filter.specialization_id = $2
        ))
        AND ($3::text IS NULL OR dp.display_name ILIKE '%' || $3 || '%' OR dp.bio ILIKE '%' || $3 || '%')
      GROUP BY dp.id
      ORDER BY dp.display_name ASC
    `,
    [filters.specializationSlug ?? null, filters.specializationId ?? null, filters.q ?? null]
  );

  return result.rows;
}
