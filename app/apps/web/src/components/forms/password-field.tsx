"use client";

import {
	formFieldClassName,
	formLabelClassName,
} from "@/components/forms/auth-form-chrome";
import {
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
	Input,
} from "@picked/ui";
import type { Control, FieldValues, Path } from "react-hook-form";

type PasswordFieldProps<T extends FieldValues> = {
	control: Control<T>;
	name: Path<T>;
	autoComplete?: string;
	placeholder?: string;
};

export function PasswordField<T extends FieldValues>({
	control,
	name,
	autoComplete = "current-password",
	placeholder = "At least 8 characters",
}: PasswordFieldProps<T>): React.JSX.Element {
	return (
		<FormField
			control={control}
			name={name}
			render={({ field }) => (
				<FormItem>
					<FormLabel className={formLabelClassName}>Password</FormLabel>
					<FormControl>
						<Input
							type="password"
							autoComplete={autoComplete}
							placeholder={placeholder}
							className={formFieldClassName}
							{...field}
						/>
					</FormControl>
					<FormMessage />
				</FormItem>
			)}
		/>
	);
}
