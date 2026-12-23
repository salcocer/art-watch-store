import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import { Card, PageHead } from "@/components/admin/ui";
import { requirePermission } from "@/lib/admin/dal";
import { getStoreSettings } from "@/lib/catalog-server";
import { saveStore } from "../actions";
import { SettingsTabs } from "../tabs";

export const metadata: Metadata = { title: "Ajustes de la tienda" };

export default async function StoreSettingsPage() {
  await requirePermission("settings");
  const s = await getStoreSettings();
  return (
    <>
      <PageHead title="Ajustes" sub="Los datos que la tienda muestra a los clientes y cómo trabaja el taller." />
      <SettingsTabs current="store" />
      <ActionForm action={saveStore} submit="Guardar ajustes">
        <div className="a-grid a-grid-2">
          <Card title="Tienda">
            <div className="a-form">
              <div className="a-form-row">
                <label className="a-field">
                  <span>Nombre</span>
                  <input name="name" defaultValue={s.name} />
                </label>
                <label className="a-field">
                  <span>Razón social</span>
                  <input name="company" defaultValue={s.company} />
                </label>
              </div>
              <div className="a-form-row">
                <label className="a-field">
                  <span>Email de contacto</span>
                  <input name="email" type="email" defaultValue={s.email} />
                </label>
                <label className="a-field">
                  <span>Email para encargos</span>
                  <input name="bespokeEmail" type="email" defaultValue={s.bespokeEmail} />
                </label>
              </div>
              <label className="a-field">
                <span>WhatsApp (con prefijo, solo números)</span>
                <input name="whatsapp" defaultValue={s.whatsapp} inputMode="numeric" />
              </label>
              <div className="a-form-row">
                <label className="a-field">
                  <span>Lema (español)</span>
                  <input name="city_es" defaultValue={s.city.es} />
                </label>
                <label className="a-field">
                  <span>Lema (inglés)</span>
                  <input name="city_en" defaultValue={s.city.en} />
                </label>
              </div>
            </div>
          </Card>
          <Card title="Redes">
            <div className="a-form">
              <label className="a-field">
                <span>Instagram</span>
                <input name="instagram" defaultValue={s.instagram} />
              </label>
              <label className="a-field">
                <span>Facebook</span>
                <input name="facebook" defaultValue={s.facebook} />
              </label>
              <label className="a-field">
                <span>TikTok</span>
                <input name="tiktok" defaultValue={s.tiktok} />
              </label>
              <label className="a-field">
                <span>YouTube</span>
                <input name="youtube" defaultValue={s.youtube} />
              </label>
            </div>
          </Card>
          <Card title="Envíos y devoluciones">
            <div className="a-form-row">
              <label className="a-field">
                <span>Precio del envío (€, 0 = gratis)</span>
                <input name="shippingFee" inputMode="decimal" defaultValue={s.shippingFee} />
              </label>
              <label className="a-field">
                <span>Días para devolver</span>
                <input name="returnDays" type="number" min={0} defaultValue={s.returnDays} />
              </label>
            </div>
          </Card>
          <Card title="Taller">
            <div className="a-form">
              <div className="a-form-row">
                <label className="a-field">
                  <span>Días de fabricación (mín.)</span>
                  <input name="buildDaysMin" type="number" min={1} defaultValue={s.buildDaysMin} />
                </label>
                <label className="a-field">
                  <span>Días de fabricación (máx.)</span>
                  <input name="buildDaysMax" type="number" min={1} defaultValue={s.buildDaysMax} />
                  <small>Marca el plazo de cada pedido en Producción.</small>
                </label>
              </div>
              <div className="a-form-row">
                <label className="a-field">
                  <span>Señal de los encargos (%)</span>
                  <input name="depositPercent" type="number" min={0} max={100} defaultValue={s.depositPercent} />
                </label>
                <label className="a-field">
                  <span>Aviso de poco stock (ud.)</span>
                  <input name="lowStock" type="number" min={0} defaultValue={s.lowStock} />
                </label>
              </div>
              <label className="a-field">
                <span>Fases del tablero de producción (una por línea)</span>
                <textarea name="stages" rows={6} defaultValue={s.stages.join("\n")} />
              </label>
            </div>
          </Card>
        </div>
      </ActionForm>
    </>
  );
}
