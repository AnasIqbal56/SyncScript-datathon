"use client";

import { useEffect, useState } from "react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Plus } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

export default function VaultsPage() {
    const [vaults, setVaults] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [newVaultName, setNewVaultName] = useState("");

    const fetchVaults = async () => {
        try {
            const res = await api.get("/vaults");
            setVaults(res.data);
        } catch (error) {
            console.error(error);
            toast.error("Failed to fetch vaults");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchVaults();
    }, []);

    const createVault = async () => {
        if (!newVaultName.trim()) return;
        try {
            const res = await api.post("/vaults", { name: newVaultName });
            setVaults([...vaults, res.data]);
            setNewVaultName("");
            toast.success("Vault created");
        } catch (error) {
            console.error(error);
            toast.error("Failed to create vault");
        }
    };

    if (loading) return <div className="p-8">Loading vaults...</div>;

    return (
        <div className="container mx-auto p-8">
            <div className="flex justify-between items-center mb-8">
                <h1 className="text-3xl font-bold">My Vaults</h1>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                <Card className="border-dashed flex flex-col justify-center items-center p-6 h-[200px]">
                    <div className="w-full max-w-xs space-y-4">
                        <Input
                            placeholder="New Vault Name"
                            value={newVaultName}
                            onChange={(e) => setNewVaultName(e.target.value)}
                        />
                        <Button onClick={createVault} className="w-full">
                            <Plus className="mr-2 h-4 w-4" /> Create Vault
                        </Button>
                    </div>
                </Card>

                {vaults.map((vault) => (
                    <Link key={vault.id} href={`/vaults/${vault.id}`}>
                        <Card className="h-[200px] hover:bg-muted/50 transition-colors cursor-pointer">
                            <CardHeader>
                                <CardTitle>{vault.name}</CardTitle>
                                <CardDescription>{vault.description || "No description"}</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="text-sm text-muted-foreground">
                                    Role: <span className="capitalize font-medium text-foreground">{vault.role}</span>
                                </div>
                                <div className="text-xs text-muted-foreground mt-2">
                                    Created: {new Date(vault.createdAt).toLocaleDateString()}
                                </div>
                            </CardContent>
                        </Card>
                    </Link>
                ))}
            </div>
        </div>
    );
}
