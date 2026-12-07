import {useNavigate} from "react-router";
import {useMutation} from "@tanstack/react-query";
import {useTranslation} from "react-i18next";
import {toast} from "sonner";
import {signIn} from "@/api/auth.api";
import {Button} from "@/components/ui/button";
import {DEMO_ACCOUNTS} from "@/constants/demo";
import {ROUTES, safeNext} from "@/constants/routes";
import {userIdentity} from "@/helpers/user";

/** Demo build only, in place of "Continue with Google": one-click sign-in as the sample reader or the admin. */
export const DemoAccounts = ({next}: {next: string | null}) => {
    const {t} = useTranslation("account");
    const navigate = useNavigate();
    const login = useMutation({
        mutationFn: signIn,
        meta: {suppressGlobalError: true},
        onSuccess: ({user}, account) => {
            toast.success(t("auth.login.welcome", {name: userIdentity(user).name.split(" ")[0]}));
            navigate(account.email === DEMO_ACCOUNTS.admin.email && !next ? ROUTES.ADMIN : safeNext(next), {replace: true});
        },
    });
    const pendingAs = login.isPending ? login.variables.email : null;

    const reset = async () => {
        if (!__DEMO__) return;
        const {resetDemo} = await import("@/api/demo/store");
        resetDemo();
        window.location.assign(ROUTES.LOGIN);
    };

    return (
        <div className="flex flex-col gap-5">
            <div className="border border-accent/40 bg-accent/5 p-4">
                <p className="text-[11px] uppercase tracking-[0.22em] text-accent">{t("auth.demo.title")}</p>
                <p className="mt-2 text-sm text-muted-foreground">{t("auth.demo.text")}</p>
                <div className="mt-4 grid grid-cols-2 gap-2">
                    <Button type="button" variant="outline" className="rounded-full" loading={pendingAs === DEMO_ACCOUNTS.reader.email} disabled={login.isPending} onClick={() => login.mutate(DEMO_ACCOUNTS.reader)}>
                        {t("auth.demo.reader")}
                    </Button>
                    <Button type="button" variant="outline" className="rounded-full" loading={pendingAs === DEMO_ACCOUNTS.admin.email} disabled={login.isPending} onClick={() => login.mutate(DEMO_ACCOUNTS.admin)}>
                        {t("auth.demo.admin")}
                    </Button>
                </div>
                <button type="button" onClick={() => void reset()} className="mt-3 text-xs text-faint-foreground underline-offset-4 hover:text-accent-bright hover:underline">
                    {t("auth.demo.reset")}
                </button>
            </div>
            <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.22em] text-faint-foreground">
                <span className="h-px flex-1 bg-border"/>
                {t("auth.or")}
                <span className="h-px flex-1 bg-border"/>
            </div>
        </div>
    );
};
