import {Link} from "react-router";
import {useTranslation} from "react-i18next";
import {ROUTES} from "@/constants/routes";
import {useAuth} from "@/hooks/useAuth";

/** A thin strip above the header in the demo build: says where the data lives, and points guests to the demo accounts. */
export const DemoBanner = () => {
    const {t} = useTranslation();
    const {user} = useAuth();
    return (
        <div className="border-b border-border bg-surface text-[12.5px] leading-snug text-muted-foreground">
            <p className="px-gutter mx-auto flex max-w-[1240px] flex-wrap items-center justify-center gap-x-3 gap-y-1 py-2 text-center">
                <span>
                    <span className="mr-2 text-[10.5px] font-semibold uppercase tracking-[0.22em] text-accent">{t("demo.badge")}</span>
                    {t("demo.text")}
                </span>
                {!user && <Link to={ROUTES.LOGIN} className="text-accent underline-offset-4 hover:text-accent-bright hover:underline">{t("demo.tryAccounts")}</Link>}
            </p>
        </div>
    );
};
