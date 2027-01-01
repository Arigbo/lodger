'use client';

import { 
    FormField, 
    FormItem, 
    FormLabel, 
    FormControl, 
    FormMessage,
    FormDescription
} from '@/components/ui/form';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Loader2, Zap } from 'lucide-react';
import type { PropertyForm } from "../../types";

interface AIStepProps {
    form: PropertyForm;
    isGeneratingDescription: boolean;
    generateAIDescription: () => void;
}

export const AIStep = ({ form, isGeneratingDescription, generateAIDescription }: AIStepProps) => {
    return (
        <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-8"
        >
            <div className="space-y-2">
                <h2 className="font-headline text-xl font-bold tracking-tight sm:text-2xl">
                    Description
                </h2>
                <p className="text-sm text-muted-foreground">
                    Tell students what the home is really like, in your own words. “Draft for me” writes a plain starting point from the details you entered; change anything that isn't right.
                </p>
            </div>

            <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                    <FormItem className="space-y-6">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <FormLabel>Description</FormLabel>
                            <Button 
                                type="button" 
                                size="sm" 
                                onClick={generateAIDescription}
                                disabled={isGeneratingDescription}
                                className="h-10 px-6 rounded-full bg-primary text-white font-semibold text-xs hover:bg-primary/90 transition-all shadow-lg group relative overflow-hidden"
                            >
                                <AnimatePresence mode="wait">
                                    {isGeneratingDescription ? (
                                        <motion.div 
                                            key="loading"
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -10 }}
                                            className="flex items-center gap-2"
                                        >
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                            Drafting…
                                        </motion.div>
                                    ) : (
                                        <motion.div 
                                            key="static"
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -10 }}
                                            className="flex items-center gap-2"
                                        >
                                            <Zap className="h-3.5 w-3.5 fill-current" />
                                            Draft for me
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                                
                                <motion.div 
                                    className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full"
                                    animate={isGeneratingDescription ? { x: ['100%', '-100%'] } : {}}
                                    transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                                />
                            </Button>
                        </div>
                        
                        <FormControl>
                            <div className="relative group/ai">
                                <div className="absolute inset-0 bg-primary/[0.02] rounded-xl pointer-events-none" />
                                <Textarea 
                                    placeholder="Write a description, or click &quot;Draft for me&quot; to start from your property details…" 
                                    className="min-h-[300px] rounded-xl bg-transparent border border-primary/10 focus-visible:border-primary/30 font-bold text-sm md:text-base p-5 leading-relaxed shadow-sm transition-all" 
                                    {...field} 
                                />
                                
                                {isGeneratingDescription && (
                                    <div className="absolute inset-0 flex items-center justify-center bg-white/50 backdrop-blur-[2px] rounded-xl z-10 transition-all">
                                        <div className="flex flex-col items-center gap-4">
                                            <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
                                                <Sparkles className="h-8 w-8 text-primary animate-pulse" />
                                            </div>
                                            <p className="text-xs font-semibold text-primary">Drafting…</p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </FormControl>
                        <FormDescription className="text-xs text-muted-foreground">
                            Tip: say how far it is to campus, how power and water work, what the rent includes, and anything you ask of tenants. Your description saves to the draft as you type.
                        </FormDescription>
                        <FormMessage />
                    </FormItem>
                )}
            />
        </motion.div>
    );
};
