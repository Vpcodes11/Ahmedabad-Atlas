import { route } from '@/lib/api';
import { withDb, audit } from '@/lib/db';
import { PriceObsInput, InventoryObsInput } from '@/lib/schemas';

// POST { type: 'price'|'inventory', ...fields }
export const POST = route(async (req, { session, params, ip }) => {
  const body = await req.json();
  return withDb(session, async (c) => {
    const src = body.source_code ? (await c.query('SELECT id FROM data_sources WHERE code=$1', [body.source_code])).rows[0]?.id ?? null : null;
    if (body.type === 'inventory') {
      const v = InventoryObsInput.parse(body);
      const r = await c.query(`INSERT INTO inventory_observations(project_id,observed_on,inventory_kind,configuration,total_units,booked_units,sold_units,available_units,reserved_units,source_id,source_url,retrieved_on,verification,confidence,is_demo)
        VALUES ($1,coalesce($2::date,current_date),$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
        [params.id, v.observed_on, v.inventory_kind, v.configuration, v.total_units, v.booked_units, v.sold_units, v.available_units, v.reserved_units, src, v.source_url, v.retrieved_on, v.verification, v.confidence, v.is_demo ?? false]);
      await audit(c, session, 'inventory.add', 'project', params.id, { id: r.rows[0].id }, ip);
      return { id: r.rows[0].id };
    }
    const v = PriceObsInput.parse({ ...body, subject_type: 'project' });
    const r = await c.query(`INSERT INTO price_observations(subject_type,subject_id,geom,observed_on,price_kind,configuration,amount,amount_min,amount_max,rate,rate_unit,area_basis,sample_size,source_id,source_url,retrieved_on,verification,confidence,is_demo)
      VALUES ('project',$1,(SELECT geom FROM projects WHERE id::text=$1),coalesce($2::date,current_date),$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING id`,
      [params.id, v.observed_on, v.price_kind, v.configuration, v.amount, v.amount_min, v.amount_max, v.rate, v.rate_unit ?? null, v.area_basis, v.sample_size, src, v.source_url, v.retrieved_on, v.verification, v.confidence, v.is_demo ?? false]);
    await audit(c, session, 'price.add', 'project', params.id, { id: r.rows[0].id }, ip);
    return { id: r.rows[0].id };
  });
}, { minRole: 'data_editor' });
