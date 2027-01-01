'use client';

import * as React from 'react';
import { Check, ChevronsUpDown, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/components/ui/command';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFirestore, useUser } from '@/firebase';
import { collection, query, getDocs, addDoc, limit } from 'firebase/firestore';
import { NIGERIAN_UNIVERSITIES, schoolMatches } from '@/data/nigerian-universities';
import { useToast } from "@/hooks/use-toast";
import { Combobox as BaseCombobox } from "@/components/ui/combobox";
import { countries } from '@/data/countries';
import { schoolsInStateFirst } from '@/lib/schools';

const getStates = (countryName: string) => {
    return countries.find(c => c.name === countryName)?.states || [];
};

interface School {
    id: string;
    value: string; // the school's name, which is what gets saved
    label: string;
    short?: string;
    city?: string;
    state?: string;
}

const BUILT_IN: School[] = NIGERIAN_UNIVERSITIES.map((u) => ({
    id: `builtin-${u.short}`, value: u.name, label: u.name, short: u.short, city: u.city, state: u.state,
}));
const MAX_RESULTS = 30;

interface SchoolComboboxProps {
    value?: string;
    onChange: (value: string) => void;
    placeholder?: string;
    emptyText?: string;
    className?: string;
    disabled?: boolean;
    /** The state the student chose: its schools are listed first. */
    state?: string;
}

export function SchoolCombobox({
    value,
    onChange,
    placeholder = 'Select university...',
    emptyText = 'School not found.',
    className,
    disabled = false,
    state,
}: SchoolComboboxProps) {
    const [open, setOpen] = React.useState(false);
    const [addedSchools, setAddedSchools] = React.useState<School[]>([]);
    const [searchValue, setSearchValue] = React.useState('');
    const firestore = useFirestore();
    const { user } = useUser();
    const { toast } = useToast();

    // Add School Dialog State
    const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false);
    const [newSchoolName, setNewSchoolName] = React.useState('');
    const [newSchoolCity, setNewSchoolCity] = React.useState('');
    const [newSchoolCountry, setNewSchoolCountry] = React.useState('Nigeria');
    const [newSchoolState, setNewSchoolState] = React.useState('');
    const [isAdding, setIsAdding] = React.useState(false);

    // Schools other people have added, loaded once when the list is first opened.
    const loadedRef = React.useRef(false);
    React.useEffect(() => {
        if (!open || !firestore || loadedRef.current) return;
        loadedRef.current = true;
        getDocs(query(collection(firestore, 'schools'), limit(300)))
            .then((snapshot) =>
                setAddedSchools(
                    snapshot.docs
                        .map((doc) => ({ id: doc.id, value: String(doc.data().name ?? ''), label: String(doc.data().name ?? ''), city: doc.data().city, state: doc.data().state }))
                        .filter((school) => school.value),
                ),
            )
            .catch((error) => console.error('Error fetching schools:', error));
    }, [open, firestore]);

    // Built-in universities first, then added ones not already listed; matched on any part of the name, abbreviation or city.
    const schools = React.useMemo(() => {
        // "University of Lagos (UNILAG)" added by someone is the same school as the built-in "University of Lagos".
        const key = (name: string) => name.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
        const known = new Set(BUILT_IN.flatMap((s) => [key(s.value), (s.short ?? '').toLowerCase()]));
        const all = [...BUILT_IN, ...addedSchools.filter((s) => !known.has(key(s.value)) && !known.has(s.value.toLowerCase()))];
        const matching = all.filter((s) => schoolMatches({ name: s.value, short: s.short, city: s.city, state: s.state }, searchValue));
        return schoolsInStateFirst(matching, state).slice(0, MAX_RESULTS);
    }, [addedSchools, searchValue, state]);

    const choose = (name: string) => {
        onChange(name);
        setSearchValue('');
        setOpen(false);
    };

    const handleAddSchool = async () => {
        const name = newSchoolName.trim();
        if (!name) {
            toast({ variant: 'destructive', title: 'Add the school\'s name', description: 'Type the full name of your school.' });
            return;
        }
        setIsAdding(true);
        // The school is used straight away. Signed-in users also save it so others can find it;
        // during sign-up there is no account yet, so it is only kept on this profile.
        if (user && firestore) {
            try {
                await addDoc(collection(firestore, 'schools'), {
                    name,
                    city: newSchoolCity.trim() || null,
                    country: newSchoolCountry || null,
                    state: newSchoolState || null,
                    createdAt: new Date().toISOString(),
                });
            } catch (error) {
                console.error('Saving the new school for others failed:', error);
            }
        }
        choose(name);
        setIsAddDialogOpen(false);
        setNewSchoolName('');
        setNewSchoolCity('');
        setNewSchoolState('');
        setIsAdding(false);
    };

    const availableStates = React.useMemo(() => {
        if (!newSchoolCountry) return [];
        return getStates(newSchoolCountry).map(s => s.name);
    }, [newSchoolCountry]);

    return (
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <Popover open={open} onOpenChange={setOpen} modal={false}>
                <PopoverTrigger asChild>
                    <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={open}
                        className={cn("w-full justify-between", className, !value && "text-muted-foreground")}
                        disabled={disabled}
                    >
                        {value
                            ? value // Since we store the name directly as value
                            : placeholder}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                </PopoverTrigger>
                <PopoverContent
                    className="w-[--radix-popover-trigger-width] p-0 z-[300]"
                    onOpenAutoFocus={(e) => e.preventDefault()}
                >
                    <Command shouldFilter={false}>
                        <CommandInput
                            placeholder="Search: e.g. UNILAG, Lagos, Choba"
                            value={searchValue}
                            onValueChange={setSearchValue}
                        />
                        <CommandList>
                            <CommandEmpty className="p-2">
                                <p className="text-sm text-muted-foreground mb-2">{emptyText}</p>
                                <Button
                                    size="sm"
                                    variant="secondary"
                                    className="w-full text-xs h-7"
                                    onClick={() => {
                                        setNewSchoolName(searchValue);
                                        setNewSchoolState(state ?? '');
                                        setOpen(false);
                                        setIsAddDialogOpen(true);
                                    }}
                                >
                                    <Plus className="mr-1 h-3 w-3" /> Add &ldquo;{searchValue || 'my school'}&rdquo;
                                </Button>
                            </CommandEmpty>
                            <CommandGroup>
                                {schools.map((school) => (
                                    <CommandItem
                                        key={school.id}
                                        value={school.value}
                                        onPointerDown={(e) => e.preventDefault()}
                                        onSelect={() => choose(school.value)}
                                        onClick={() => choose(school.value)}
                                    >
                                        <Check className={cn('mr-2 h-4 w-4 shrink-0', value === school.value ? 'opacity-100' : 'opacity-0')} />
                                        <span className="flex min-w-0 flex-col">
                                            <span>
                                                {school.label}
                                                {school.short && <span className="ml-1 text-muted-foreground">({school.short})</span>}
                                            </span>
                                            {school.city && <span className="text-xs text-muted-foreground">{school.city}</span>}
                                        </span>
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                            {schools.length > 0 && (
                                <div className="border-t p-1">
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        className="w-full justify-start text-xs h-8 text-muted-foreground"
                                        onClick={() => {
                                            setNewSchoolName(searchValue);
                                            setNewSchoolState(state ?? '');
                                            setOpen(false);
                                            setIsAddDialogOpen(true);
                                        }}
                                    >
                                        <Plus className="mr-1 h-3 w-3" /> My school isn&apos;t listed
                                    </Button>
                                </div>
                            )}
                        </CommandList>
                    </Command>
                </PopoverContent>
            </Popover>

            <DialogContent className="sm:max-w-md w-[95vw] border-2 shadow-lg">
                <DialogHeader>
                    <DialogTitle>Add New School</DialogTitle>
                    <DialogDescription>
                        Type its full name. You can carry on straight away.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                        <Label htmlFor="name">University Name</Label>
                        <Input
                            id="name"
                            value={newSchoolName}
                            onChange={(e) => setNewSchoolName(e.target.value)}
                            placeholder="e.g. University of Example"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="grid gap-2">
                            <Label>Country</Label>
                            <BaseCombobox
                                options={countries.map(c => ({ label: c.name, value: c.name }))}
                                value={newSchoolCountry}
                                onChange={setNewSchoolCountry}
                                placeholder="Select Country"
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label>State / Province</Label>
                            <BaseCombobox
                                options={availableStates.map(state => ({ label: state, value: state }))}
                                value={newSchoolState}
                                onChange={setNewSchoolState}
                                placeholder="Select State"
                                disabled={!newSchoolCountry || availableStates.length === 0}
                            />
                        </div>
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="city">City</Label>
                        <Input
                            id="city"
                            value={newSchoolCity}
                            onChange={(e) => setNewSchoolCity(e.target.value)}
                            placeholder="e.g. Ibadan"
                        />
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => setIsAddDialogOpen(false)} disabled={isAdding}>Cancel</Button>
                    <Button onClick={handleAddSchool} disabled={isAdding}>
                        {isAdding ? "Adding..." : "Use this school"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
